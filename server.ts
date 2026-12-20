import { defineRpcContract, type BbPluginApi } from '@get-bb/plugin-sdk';
import { z } from 'zod';

export const rpcContract = defineRpcContract({
  git_action: {
    input: z.object({ environmentId: z.string().min(1), action: z.enum(['commit', 'commit_push', 'push']), message: z.string().max(4000), stage: z.boolean() }),
    output: z.object({ message: z.string() }),
  },
});

export default function plugin(bb: BbPluginApi) {
  const active = new Set<string>();
  async function git(environmentId: string, args: string[]) {
    const terminal = await bb.sdk.terminals.create({ scope: { kind: 'environment', environmentId }, cols: 120, rows: 24, title: 'Git panel', start: { mode: 'argv', argv: ['git', ...args] } });
    let output = '';
    let seq = 0;
    try {
      const deadline = Date.now() + 120000;
      while (Date.now() < deadline) {
        const result = await bb.sdk.terminals.output({ terminalId: terminal.id, sinceSeq: seq });
        seq = result.nextSeq;
        output += result.chunks.map(chunk => Buffer.from(chunk.dataBase64, 'base64').toString('utf8')).join('');
        if (result.status === 'exited') {
          if (result.exitCode !== 0) throw new Error(output.trim() || `Git завершился с кодом ${result.exitCode}`);
          return output.trim();
        }
        if (result.status === 'disconnected') throw new Error('Соединение с машиной потеряно. Проверьте состояние Git перед повтором.');
        await new Promise(resolve => setTimeout(resolve, 300));
      }
      throw new Error('Превышено время ожидания Git. Проверьте состояние репозитория перед повтором.');
    } finally { await bb.sdk.terminals.close({ terminalId: terminal.id, mode: 'force' }).catch(() => {}); }
  }
  bb.rpc.register(rpcContract, {
    git_action: async ({ environmentId, action, message, stage }) => {
      if (active.has(environmentId)) throw new Error('Операция Git уже выполняется.');
      active.add(environmentId);
      let committed = false;
      try {
        if (action !== 'push') {
          if (!message.trim()) throw new Error('Введите сообщение коммита.');
          if (stage) await git(environmentId, ['add', '-A']);
          await git(environmentId, ['commit', '-m', message.trim()]);
          committed = true;
        }
        if (action !== 'commit') {
          try { await git(environmentId, ['-c', 'credential.interactive=never', 'push']); }
          catch (error) { throw new Error(`${committed ? 'Коммит создан, но отправить его не удалось: ' : ''}${error instanceof Error ? error.message : String(error)}`); }
        }
        return { message: action === 'commit' ? 'Коммит создан.' : action === 'push' ? 'Изменения отправлены.' : 'Коммит создан и отправлен.' };
      } finally { active.delete(environmentId); }
    },
  });
}
