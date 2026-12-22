<!-- local-tickets
{
  "id": "TICKET-0002",
  "title": "Build dependency validation and readiness analysis",
  "project": "tickets",
  "status": "done",
  "priority": 0,
  "blockedBy": ["TICKET-0001", "PROJECT-0002"],
  "createdAt": "2026-12-20T20:00:04Z"
}
-->

# Build dependency validation and readiness analysis

Build the in-memory dependency graph and the validation rules shared by read and
mutation commands.

## Scope

- Index tickets by ID and derive forward `blocks` edges from `blockedBy`.
- Detect duplicate IDs, missing dependencies, duplicate dependency entries,
  self-dependencies, and cycles.
- Validate allowed statuses, priorities, timestamps, identifier uniqueness, and
  configured project membership.
- Determine whether each ticket is ready or blocked.
- Calculate effective priority from base priority and project adjustment.
- Treat only `done` dependencies as satisfied; `cancelled` remains unsatisfied.
- Expose pure graph and readiness operations without CLI formatting.

## Acceptance criteria

- Every invalid graph condition in the RFC is detected with actionable errors.
- Cycle errors identify the involved tickets.
- Readiness results distinguish open, blocked, doing, done, and cancelled work.
- Cross-project dependencies and effective priorities are handled consistently.
- Forward and reverse dependency relationships are deterministic.
- Unit tests cover branching graphs, disconnected graphs, and all invalid cases.
