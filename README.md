# Git Panel

The panel appears only when BB identifies the thread's environment as a Git repository. Ordinary folders skip status polling and Git commands. Repositories without an upstream still show the panel.

Adds Git actions to the thread context card. Enter a commit message and use Commit, Commit and push, or Push. Commit actions stage all changes before committing. Push uses the current branch's configured upstream and existing Git credentials. If there is no upstream, choose a remote and destination branch before pushing, and optionally save the upstream for future pushes. Existing remote branch suggestions come from local remote-tracking refs. Errors are displayed in the panel; if a push fails after a commit, the commit remains local.

Actions run on the machine and in the environment of the displayed thread. They use Git's normal hooks and configuration. Commit messages are required. The Generate button invokes the Codex CLI on the environment machine with a bounded diff and file status; it uses the local Codex configuration and requires an authenticated CLI. It fills the field without committing. The configured Codex model determines latency and cost; no specific inexpensive model is guaranteed.

Build with `bb plugin build .`; run `node --test test/git-action.test.mjs` after building, then `bb plugin reload git-panel`.
