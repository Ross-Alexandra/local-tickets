---
name: propose-commit-message
description: Propose a Git commit message for changes in the Local Tickets repository using its current commit history and the user's intended commit scope.
---

# Propose a commit message

1. Read recent subjects and bodies with `git log -12 --format='%s%n%b'`. Favor recent commits for comparable work and use the current history if its conventions have changed.
2. Check `git status --short`, the staged diff, and the unstaged diff. Read relevant untracked files because `git diff` omits them. Follow the user's explicit scope. Otherwise, use staged changes when present, or use the changes for the task under discussion when nothing is staged. Flag unrelated changes or ambiguous scope outside the proposed message.
3. Match the repository's style. Ticket work usually uses `<TICKET-ID> - Adds ...` and a blank line followed by short bullets. Other work can use a plain subject in the same voice. Use the ID only when supported by the request or diff. Summarize behavior, important guarantees, and relevant tests or docs. Mention a ticket being marked done or a lockfile update only when it is in scope and present.

Return one ready-to-copy commit message in a fenced text block. This workflow uses read-only Git commands and leaves staging and committing to a separate request.
