# Git Panel

Adds Git actions to the thread context card. Enter a commit message, choose whether to stage all changes, and use Commit, Commit and push, or Push. Without staging, Git commits the existing index. Push uses the current branch's configured upstream and existing Git credentials. Errors are displayed in the panel; if a push fails after a commit, the commit remains local.

Actions run on the machine and in the environment of the displayed thread. They use Git's normal hooks and configuration. Commit messages are required. The Generate button invokes the Codex CLI on the environment machine with a bounded diff and file status; it uses the local Codex configuration and requires an authenticated CLI. It fills the field without committing. The configured Codex model determines latency and cost; no specific inexpensive model is guaranteed.

Build with `bb plugin build .`; run `node --test test/git-action.test.mjs` after building, then `bb plugin reload git-panel`.
