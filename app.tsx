import { useEffect, useState } from 'react';
import { definePluginApp, experimental_InfoSection as InfoSection, experimental_THREAD_INFO_SECTION_GROUPS, experimental_useEnvironment as useEnvironment, useRpc, type ExperimentalThreadContextCardProps } from '@get-bb/plugin-sdk/app';
import type { rpcContract } from './server';

function CommitIcon() {
  return <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M2 12h6m8 0h6" /><circle cx="12" cy="12" r="4" /></svg>;
}

function PushIcon() {
  return <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M8 18H6a4 4 0 0 1-.2-8A6.5 6.5 0 0 1 18.5 9 4.5 4.5 0 0 1 19 18h-2" /><path d="M12 21v-9m-3 3 3-3 3 3" /></svg>;
}

function GitPanel({ environment }: ExperimentalThreadContextCardProps) {
  const { environment: workspace } = useEnvironment(environment?.id ?? '');
  if (!workspace?.isGitRepo || workspace.id !== environment?.id) return null;
  return <GitActions key={workspace.id} environmentId={workspace.id} />;
}

function GitActions({ environmentId }: { environmentId: string }) {
  const rpc = useRpc<typeof rpcContract>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [ahead, setAhead] = useState<number | null>(null);
  useEffect(() => {
    setAhead(null);
    if (busy) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const status = await rpc.call('push_status', { environmentId });
        if (!cancelled) setAhead(status.ahead);
      } catch {
        if (!cancelled) setAhead(null);
      } finally {
        if (!cancelled) timer = setTimeout(refresh, 10000);
      }
    }
    void refresh();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [rpc, environmentId, busy]);
  async function generate() {
    if (busy) return;
    setBusy(true); setResult('');
    try {
      const response = await rpc.call('generate_message', { environmentId, stage: true });
      setMessage(response.message);
    } catch (error) { setResult(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  }
  async function run(action: 'commit' | 'commit_push' | 'push') {
    if (busy) return;
    setBusy(true); setResult('');
    try {
      const response = await rpc.call('git_action', { environmentId, action, message, stage: true });
      setResult(response.message);
      if (action !== 'push') setMessage('');
    } catch (error) { setResult(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  }
  return <InfoSection label="Git">
    <div className="flex flex-col gap-1 px-2 pb-1">
      <div className="relative">
        <textarea className="w-full rounded border border-border bg-transparent py-1 pl-2 pr-9 text-xs" placeholder="Сообщение коммита" value={message} onChange={event => setMessage(event.target.value)} />
        <button type="button" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded hover:bg-surface-hover disabled:opacity-50" aria-label="Сгенерировать сообщение с помощью Codex" title="Сгенерировать сообщение с помощью Codex" disabled={busy} onClick={generate}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 4 14h7l-1 8 10-12h-7z" /></svg>
        </button>
      </div>
      <button className="flex items-center gap-2 rounded bg-surface-hover px-2 py-1 text-left text-xs disabled:opacity-50" disabled={busy || !message.trim()} onClick={() => run('commit')}><CommitIcon />Зафиксировать</button>
      <button className="flex items-center gap-2 rounded bg-surface-hover px-2 py-1 text-left text-xs disabled:opacity-50" disabled={busy || !message.trim()} onClick={() => run('commit_push')}><PushIcon />Зафиксировать и отправить</button>
      <button className="flex items-center gap-2 rounded bg-surface-hover px-2 py-1 text-left text-xs disabled:opacity-50" disabled={busy || ahead === 0} title={ahead === 0 ? 'Нет коммитов для отправки' : undefined} onClick={() => run('push')}><PushIcon />Отправить</button>
      {busy && <span className="text-xs">Выполняется…</span>}
      {result && <div role="status" className="whitespace-pre-wrap break-words text-xs">{result}</div>}
    </div>
  </InfoSection>;
}
export default definePluginApp(app => {
  app.slots.experimental_threadContextCardSection({ id: 'git-actions', group: experimental_THREAD_INFO_SECTION_GROUPS.changes, component: GitPanel });
});
