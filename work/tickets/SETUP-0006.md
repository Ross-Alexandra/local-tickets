<!-- local-tickets
{
  "id": "SETUP-0006",
  "title": "Evaluate native binary distribution",
  "project": "setup",
  "status": "cancelled",
  "priority": 3,
  "blockedBy": [],
  "createdAt": "2026-12-29T00:15:23.585Z"
}
-->

# Evaluate native binary distribution

## Decision

Cancelled because the current installation options meet our needs and
requiring Node.js is acceptable. A standalone executable would add
platform-specific builds and release checks without a clear benefit.

## Original scope

Assess whether a standalone executable would benefit users without Node.js.

### Acceptance criteria

- Compare build tooling, supported platforms, artifact sizes and update costs.
- Record a recommendation covering template loading, licensing and launcher compatibility.
