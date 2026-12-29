<!-- local-tickets
{
  "id": "TICKET-0001",
  "title": "Implement ticket parsing and the read-only store",
  "project": "tickets",
  "status": "done",
  "priority": 0,
  "blockedBy": ["SETUP-0001", "SETUP-0002"],
  "createdAt": "2026-12-20T20:00:03Z"
}
-->

# Implement ticket parsing and the read-only store

Implement the canonical parser for Markdown tickets and a read-only ticket store
that loads files from the configured `tickets/` directory.

[TICKET-0008](TICKET-0008.md) supersedes the original heading-based title
extraction described below.

## Scope

- Parse the leading `local-tickets` HTML comment as strict JSON.
- Extract the first Markdown heading as the title.
- Validate the required field shapes, including explicit project membership,
  without performing graph-wide validation.
- Retain the source path and document body needed by later commands.
- Load ticket Markdown files deterministically while ignoring workspace control
  documents outside `tickets/`.
- Report malformed documents with their source path and useful context.

## Acceptance criteria

- Valid RFC examples parse into a stable ticket representation.
- Missing metadata, malformed JSON, invalid field types, and missing titles are
  rejected with source-aware errors.
- Non-ticket files do not enter the store.
- File enumeration order cannot change command output.
- Parser and store behavior are covered by focused tests.
