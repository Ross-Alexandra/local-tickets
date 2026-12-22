<!-- local-tickets-project
{
  "id": "tickets",
  "title": "Implement ticket workflows",
  "status": "active",
  "default": true,
  "priorityAdjustment": 0,
  "identifiers": {
    "strategy": "sequential",
    "prefix": "TICKET",
    "padding": 4
  },
  "createdAt": "2026-12-21T18:00:01Z"
}
-->

# Implement ticket workflows

Implement ticket parsing, dependency analysis, selection, mutation, identifier
generation, and graph output.

## Completion criteria

- Tickets remain readable Markdown with validated machine metadata.
- Read and mutation commands implement the RFC semantics.
- Cross-project dependencies and effective priority remain deterministic.
- Ticket retention safely preserves, archives, or deletes completed work.
