# Git Panel

Adds Git actions to the thread context card. Enter a commit message, choose whether to stage all changes, and use Commit, Commit and push, or Push. Without staging, Git commits the existing index. Push uses the current branch's configured upstream and existing Git credentials. Errors are displayed in the panel; if a push fails after a commit, the commit remains local.

Actions run on the machine and in the environment of the displayed thread. They use Git's normal hooks and configuration. Commit messages are required. The panel does not generate them automatically.

Build with `bb plugin build .`; run `node --test test/git-action.test.mjs` after building, then `bb plugin reload git-panel`.
