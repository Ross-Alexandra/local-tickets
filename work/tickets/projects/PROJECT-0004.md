<!-- local-tickets
{
  "id": "PROJECT-0004",
  "title": "Implement ticket and project retention",
  "project": "projects",
  "status": "done",
  "priority": 1,
  "blockedBy": ["PROJECT-0003", "TICKET-0005", "TICKET-0006"],
  "createdAt": "2026-12-21T20:00:04Z"
}
-->

# Implement ticket and project retention

Implement independent preserve, archive, and delete strategies for terminal
tickets and closed projects, including recovery of retention actions missed by
manual metadata edits.

## Scope

- Apply ticket retention after `ticket done` or `ticket cancel` and project
  retention after explicit `project close`.
- Keep preserved history indexed but hidden from default active views.
- Move archived entities only into validated workspace-relative directories and
  keep them queryable and available to graph validation.
- Delete terminal tickets by removing reverse `blockedBy` references, validating
  the proposed graph, atomically rewriting dependents, and deleting last when
  the ticket is done.
- Delete cancelled tickets only when unreferenced; otherwise report pending
  retention until their dependencies are explicitly removed or replaced.
- Refuse project deletion while retained or archived tickets reference it.
- Validate incompatible project-delete and ticket-retention combinations.
- Implement top-level `clean` and `clean --dry-run` for pending ticket and
  project retention.

## Acceptance criteria

- Ticket and project strategies can be configured independently where their
  combination preserves referential integrity.
- Preserved, archived, and deleted entities have the RFC-defined visibility.
- Ticket deletion removes every metadata dependency reference without touching
  prose mentions of the ticket ID.
- Cancelled dependencies are never treated as satisfied by retention cleanup.
- A failure during dependent rewrites leaves a valid, retryable graph with the
  terminal ticket still present.
- Project deletion cannot orphan tickets.
- `clean` reconciles pending retention for tickets and projects after manual
  status edits and is safe to run repeatedly.
- Integration tests cover all valid strategies, invalid combinations, partial
  failures, archive paths, and cross-project dependencies.
