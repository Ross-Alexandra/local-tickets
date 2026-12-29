<!-- local-tickets
{
  "id": "SETUP-0005",
  "title": "Add a shared command for editing ticket and project titles",
  "project": "setup",
  "status": "done",
  "priority": 3,
  "blockedBy": [
    "TICKET-0008",
    "SETUP-0004"
  ],
  "createdAt": "2026-12-22T20:00:01Z"
}
-->

# Add a shared command for editing ticket and project titles

After the initial release, add a top-level command for changing titles. Select
the entity type explicitly because ticket and project IDs occupy separate
namespaces.

```sh
./work/lt edit-title ticket CORE-0002 "Add document autosave"
./work/lt edit-title project core "Core implementation"
```

## Acceptance criteria

- Both forms require a nonblank title and update the metadata title and visible
  Markdown heading together. If the document has no title heading, add one.
- The command preserves the entity ID, file path, unrelated metadata, and
  unrelated Markdown content.
- Both forms use the existing validated write path for their entity type.
- Top-level CLI help and workspace guidance make both forms discoverable.
- Tests cover both entity types and confirm failed edits leave files unchanged.
