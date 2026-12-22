# Local Tickets workflow

The implementation backlog is stored in `tickets/`. Read the full ticket before
starting work and treat its acceptance criteria as part of the task.

Until `work/lt` is implemented, update ticket metadata manually and preserve the
JSON-in-HTML-comment format. A ticket is ready when its status is `open` and
every ticket in `blockedBy` is `done`. Select the ready ticket with the lowest
effective priority (ticket priority plus its project's `priorityAdjustment`),
breaking ties by `createdAt` and then ID.

Project specifications live in `projects/`. A project is closed explicitly only
after all of its tickets are terminal and its completion criteria have been
reviewed. This repository preserves completed tickets and projects as dogfooding
history; do not delete or relocate them when marking them complete.

When working on a ticket:

1. Change its status from `open` to `doing` before implementation.
2. Keep changes within its stated scope. Record newly discovered work as a new
   ticket instead of silently expanding the current ticket.
3. Add or update automated tests required by its acceptance criteria.
4. Change its status to `done` only after every acceptance criterion is met.
5. Once the CLI supports the relevant operations, select work with
   `./work/lt ticket next` and use `./work/lt ticket` subcommands to update
   tickets. Run `./work/lt validate` after ticket changes.

Cancellation does not satisfy a dependency. Remove or replace a cancelled
dependency explicitly before treating a dependent ticket as ready.

When renaming a ticket or project manually, update its JSON `title` and its
visible Markdown heading. The CLI reads the JSON title. See
[SETUP-0005](tickets/SETUP-0005.md) for the planned shared title-editing command.
