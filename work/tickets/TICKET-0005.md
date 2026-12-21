<!-- local-tickets
{
  "id": "TICKET-0005",
  "project": "tickets",
  "status": "open",
  "priority": 1,
  "blockedBy": ["TICKET-0003", "TICKET-0004"],
  "createdAt": "2026-12-20T20:00:07Z"
}
-->

# Implement ticket creation and lifecycle commands

Add the commands needed to create work and move it through its lifecycle using
the shared validated write path.

## Scope

- Implement `add`, including title, priority, optional explicit ID, optional
  `--project`, and initial body generation.
- Resolve an omitted project using the single-project and configured-default
  rules; require `--project` when neither applies.
- Implement `start`, `done`, `cancel`, and `reopen`.
- Define and enforce valid status transitions with helpful diagnostics.
- Preserve user-authored Markdown when changing metadata.
- Return useful human and JSON representations of changed tickets.

## Acceptance criteria

- `add` uses the configured identifier strategy and creates a valid ticket.
- Created tickets always persist explicit project membership.
- Lifecycle commands perform only allowed transitions and reject invalid ones.
- A failed validation or write leaves all ticket files unchanged.
- The created ticket template is readable and includes an acceptance-criteria
  section.
- End-to-end tests cover successful commands, invalid transitions, and JSON
  output.
