<!-- local-tickets
{
  "id": "TICKET-0010",
  "title": "Render ticket dependencies as a terminal tree",
  "project": "tickets",
  "status": "done",
  "priority": 2,
  "blockedBy": [
    "TICKET-0007"
  ],
  "createdAt": "2026-12-28T23:58:02.559Z"
}
-->

# Render ticket dependencies as a terminal tree

Show the validated dependency graph directly in a terminal. Separate tree
layout from label formatting and simplify the existing Mermaid renderer.

## Acceptance criteria

- Interactive output defaults to Unicode and redirected output stays Mermaid.
- Explicit terminal, ASCII, Mermaid and JSON formats work on either stream.
- Expand each ticket once and reference shared dependents on later visits.
- Include all states, isolated roots, a summary and a symbol legend.
- Test traversal, safe labels, formatting and CLI defaults. Document the formats.
