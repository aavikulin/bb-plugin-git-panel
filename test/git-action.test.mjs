import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import plugin from '../dist/server.js';

test('commit and push act on the environment and report failures', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bb-git-panel-'));
  const repo = join(root, 'repo'), remote = join(root, 'remote.git');
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
  try {
    execFileSync('git', ['init', '--bare', remote]);
    execFileSync('git', ['init', repo]);
    git('config', 'user.name', 'Test'); git('config', 'user.email', 'test@example.com');
    git('remote', 'add', 'origin', remote);
    await writeFile(join(repo, 'file.txt'), 'one');
    const processes = new Map(); let handler; let generate; let pushStatus; let next = 0;
    const bb = { rpc: { register(_contract, handlers) { handler = handlers.git_action; generate = handlers.generate_message; pushStatus = handlers.push_status; } }, sdk: { terminals: {
      async create({ start }) {
        const id = String(++next), child = start.argv[0] === 'codex' ? spawn(process.execPath, ['-e', `console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:${JSON.stringify('feat: Describe changes\n\nExplain why the change exists.')}}}))`]) : spawn(start.argv[0], start.argv.slice(1), { cwd: repo });
        const state = { child, chunks: [], done: false, code: null };
        processes.set(id, state);
        child.stdout.on('data', data => state.chunks.push(data)); child.stderr.on('data', data => state.chunks.push(data));
        child.on('close', code => { state.done = true; state.code = code; });
        return { id };
      },
      async output({ terminalId, sinceSeq }) {
        const state = processes.get(terminalId);
        return { status: state.done ? 'exited' : 'running', exitCode: state.code, nextSeq: state.chunks.length, chunks: state.chunks.slice(sinceSeq).map(data => ({ dataBase64: data.toString('base64') })) };
      },
      async close() {},
    } } };
    plugin(bb);
    const args = { environmentId: 'env-test', message: 'First change', stage: true };
    const generated = (await generate({ environmentId: 'env-test', stage: true })).message;
    assert.equal(generated, 'feat: Describe changes\n\nExplain why the change exists.');
    await assert.rejects(generate({ environmentId: 'env-test', stage: false }), /Нет изменений/);
    await handler({ ...args, message: generated, action: 'commit' });
    assert.equal(git('log', '-1', '--format=%B').trim(), generated);
    assert.equal((await pushStatus({ environmentId: 'env-test' })).ahead, null);
    const branch = git('branch', '--show-current').trim();
    git('push', '-u', 'origin', branch);
    assert.equal((await pushStatus({ environmentId: 'env-test' })).ahead, 0);
    await writeFile(join(repo, 'ahead.txt'), 'ahead');
    git('add', 'ahead.txt'); git('commit', '-m', 'Ahead');
    assert.equal((await pushStatus({ environmentId: 'env-test' })).ahead, 1);
    await writeFile(join(repo, 'file.txt'), 'two');
    await handler({ ...args, message: 'Second change', action: 'commit_push' });
    assert.equal(execFileSync('git', ['--git-dir', remote, 'log', '-1', '--format=%s', branch], { encoding: 'utf8' }).trim(), 'Second change');
    assert.equal((await pushStatus({ environmentId: 'env-test' })).ahead, 0);
    await assert.rejects(handler({ ...args, message: '', action: 'commit' }), /Введите сообщение/);
    git('remote', 'set-url', 'origin', join(root, 'missing'));
    await writeFile(join(repo, 'file.txt'), 'three');
    await assert.rejects(handler({ ...args, message: 'Third change', action: 'commit_push' }), /Коммит создан, но отправить/);
    assert.equal(git('log', '-1', '--format=%s').trim(), 'Third change');
  } finally { await rm(root, { recursive: true, force: true }); }
});
