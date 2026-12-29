<!-- local-tickets
{
  "id": "SETUP-0009",
  "title": "Extract shared template rendering and migrate Bash completion",
  "project": "setup",
  "status": "done",
  "priority": 2,
  "blockedBy": [],
  "createdAt": "2026-12-29T01:05:53.938Z"
}
-->

# Extract shared template rendering and migrate Bash completion

Share template registration and rendering between initialization and Bash
completion. Keep file creation and replacement policies in initialization.

## Acceptance criteria

- Register templates and required placeholders in a typed shared manifest.
- Preserve generated guides, launchers and Bash completion output.
- Test registration, literal substitution and missing placeholder diagnostics.
- Package all templates and document the extension boundary.
