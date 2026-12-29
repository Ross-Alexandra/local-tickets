<!-- local-tickets
{
  "id": "TICKET-0008",
  "title": "Read ticket titles from metadata",
  "project": "tickets",
  "status": "done",
  "priority": 0,
  "blockedBy": ["TICKET-0001"],
  "createdAt": "2026-12-22T20:00:00Z"
}
-->

# Read ticket titles from metadata

Follow up on [TICKET-0001](TICKET-0001.md) by making the JSON metadata title
authoritative for the CLI.

## Acceptance criteria

- The parser requires a nonblank string title in metadata and preserves the
  body verbatim, including bodies with a different heading or no heading.
- All existing ticket files include the title in metadata.
- The RFC explains how the CLI title and rendered heading can diverge.
- The ticket creation backlog requires an initial heading and metadata title.
- Focused tests cover invalid metadata titles and independence from headings.
