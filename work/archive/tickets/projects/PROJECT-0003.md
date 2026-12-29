<!-- local-tickets
{
  "id": "PROJECT-0003",
  "title": "Implement project lifecycle commands",
  "project": "projects",
  "status": "done",
  "priority": 1,
  "blockedBy": [
    "PROJECT-0002",
    "TICKET-0005"
  ],
  "createdAt": "2026-12-21T20:00:03Z"
}
-->

# Implement project lifecycle commands

Implement creation, inspection, activation, explicit closure, and reopening for
project Markdown resources.

## Scope

- Implement `project add`, `show`, `list`, `start`, `close`, and `reopen`.
- Write the project title to metadata and use it for the initial Markdown
  heading when creating a project.
- Support planned, active, and closed list filters and stable JSON output.
- Require all project tickets to be done or cancelled before closure.
- Refuse closure while the project is default unless another default is selected.
- Record `closedAt` and preserve space for a human closing summary.
- Reopen closed projects to active without changing existing ticket IDs.

## Acceptance criteria

- Project lifecycle transitions enforce the RFC state machine.
- `project add` creates a project with a nonblank metadata title and a matching
  initial heading.
- Completing the final ticket does not close its project automatically.
- Project closure validates terminal tickets and default selection before write.
- Reopening makes the project eligible for new tickets and default selection.
- Project Markdown bodies survive metadata mutations unchanged.
- End-to-end tests cover every command, transition, and refusal case.
