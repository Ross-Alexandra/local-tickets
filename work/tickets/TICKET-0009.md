<!-- local-tickets
{
  "id": "TICKET-0009",
  "title": "Add a discoverable workflow for updating ticket titles",
  "project": "tickets",
  "status": "open",
  "priority": 3,
  "blockedBy": ["TICKET-0008", "SETUP-0004"],
  "createdAt": "2026-12-22T20:00:01Z"
}
-->

# Add a discoverable workflow for updating ticket titles

After the initial release, add an in-band way to rename a ticket, such as a
`ticket title` command. Make it discoverable so agents changing a title can find
the supported workflow through CLI help or workspace guidance.

## Acceptance criteria

- The workflow updates the metadata title and the rendered title together
  while preserving unrelated body content and metadata.
- The workflow uses the existing validated write path.
- Help or workspace guidance directs agents to the supported rename workflow.
