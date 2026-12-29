<!-- local-tickets
{
  "id": "PROJECT-0001",
  "title": "Implement project document parsing and storage",
  "project": "projects",
  "status": "done",
  "priority": 0,
  "blockedBy": ["SETUP-0001", "SETUP-0002"],
  "createdAt": "2026-12-21T20:00:01Z"
}
-->

# Implement project document parsing and storage

Implement the canonical parser and read-only store for first-class project
Markdown documents in the active and archived project directories.

## Scope

- Parse the leading `local-tickets-project` HTML comment as strict JSON.
- Read the required nonblank string `title` from metadata and preserve the
  human-authored Markdown body verbatim.
- Validate field shapes for ID, lifecycle status, timestamps, default selection,
  priority adjustment, and identifier settings.
- Load active and archived project files deterministically while retaining their
  location and archival state.
- Report malformed documents with source-aware errors.

## Acceptance criteria

- Valid RFC project examples parse into a stable project representation.
- Planned, active, and closed metadata shapes are supported, with `closedAt`
  required only for closed projects.
- Missing metadata, malformed JSON, invalid field types, and missing or blank
  metadata titles are rejected with source-aware errors.
- Projects with no Markdown heading or a heading that differs from the metadata
  title still load and use the metadata title.
- Active and archived stores cannot silently provide duplicate project IDs.
- Parser and store behavior are covered by focused tests.
