# Implementation work

This directory dogfoods the Local Tickets format while the CLI described in
[`../rfc.md`](../rfc.md) is being implemented.

Ticket files live in `tickets/`. During bootstrapping there is no `work/lt`
launcher, so readiness must be determined from ticket metadata manually:

1. Consider only tickets with `"status": "open"`.
2. Exclude tickets whose `blockedBy` entries are not all `done`.
3. Add each ticket's base priority to its project's `priorityAdjustment` from
   `projects/<project-id>.md` and choose the lowest result.
4. Break ties by oldest `createdAt`, then lexicographically smallest ID.

Priorities follow the RFC convention:

```text
0  urgent / critical path
1  high
2  normal
3  low
```

The backlog is divided into three first-class projects:

- `setup` establishes the executable, workspace, integration, and release
  foundations.
- `tickets` implements ticket parsing, selection, mutation, and visualization.
- `projects` implements project specifications, lifecycle, and retention.

Follow the [CLI architecture](../ARCHITECTURE.md) when adding commands or
shared modules. Once the launcher and read commands exist, use these commands
instead of the manual process:

```sh
./work/lt ticket next
./work/lt ticket list --ready
./work/lt validate
```

Both ticket and project retention use `preserve`, intentionally leaving this
repository as a historical example after the work is complete.
