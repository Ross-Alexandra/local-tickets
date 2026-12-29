<!-- local-tickets
{
  "id": "TICKET-0005",
  "title": "Implement ticket creation and lifecycle commands",
  "project": "tickets",
  "status": "done",
  "priority": 1,
  "blockedBy": [
    "TICKET-0003",
    "TICKET-0004"
  ],
  "createdAt": "2026-12-20T20:00:07Z"
}
-->

# Implement ticket creation and lifecycle commands

Add the commands needed to create work and move it through its lifecycle using
the shared validated write path.

## Scope

- Implement `ticket add`, including title, priority, optional explicit ID,
  optional `--project`, and initial body generation.
- Store the supplied title in metadata and use it to generate the initial
  Markdown heading.
- Resolve an omitted project using the single-project and configured-default
  rules; require `--project` when neither applies.
- Implement `ticket start`, `ticket done`, `ticket cancel`, and `ticket reopen`.
- Define and enforce valid status transitions with helpful diagnostics.
- Preserve user-authored Markdown when changing metadata.
- Return useful human and JSON representations of changed tickets.

## Acceptance criteria

- `ticket add` uses the configured identifier strategy and creates a valid ticket.
- Created tickets always persist explicit project membership.
- Created tickets have a nonblank metadata title and a matching visible heading.
- Lifecycle commands perform only allowed transitions and reject invalid ones.
- A failed validation or write leaves all ticket files unchanged.
- The created ticket template is readable and includes an acceptance-criteria
  section.
- End-to-end tests invoke the grouped commands and cover successful operations,
  invalid transitions, and JSON output.
