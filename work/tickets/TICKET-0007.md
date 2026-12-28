<!-- local-tickets
{
  "id": "TICKET-0007",
  "title": "Implement dependency graph output",
  "project": "tickets",
  "status": "done",
  "priority": 2,
  "blockedBy": [
    "TICKET-0003"
  ],
  "createdAt": "2026-12-20T20:00:09Z"
}
-->

# Implement dependency graph output

Expose the validated dependency model as Mermaid and JSON for human review and
automation.

## Scope

- Implement `ticket graph` with Mermaid as its default format.
- Implement `ticket graph --format mermaid` and `ticket graph --format json`.
- Render edges from blocking ticket to dependent ticket.
- Visually distinguish ready, blocked, doing, done, and cancelled tickets.
- Identify project membership and expose base and effective priorities.
- Keep output deterministic and safe for ticket titles containing Mermaid
  punctuation.
- Leave DOT output outside the initial implementation.

## Acceptance criteria

- The graph direction matches the RFC and `blockedBy` semantics.
- Mermaid output renders representative branching and disconnected backlogs.
- JSON output uses a documented, stable node-and-edge structure.
- Status and readiness styling is distinguishable without relying only on color.
- Snapshot or equivalent tests cover escaping, states, and deterministic order.
