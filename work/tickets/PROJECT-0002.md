<!-- local-tickets
{
  "id": "PROJECT-0002",
  "title": "Implement project validation and selection semantics",
  "project": "projects",
  "status": "open",
  "priority": 0,
  "blockedBy": ["PROJECT-0001", "TICKET-0001"],
  "createdAt": "2026-12-21T20:00:02Z"
}
-->

# Implement project validation and selection semantics

Connect project definitions to tickets and implement workspace-wide project
invariants, default selection, identifier namespaces, and effective priority.

## Scope

- Require every ticket to reference an existing active or archived project.
- Enforce unique project IDs and identifier namespaces.
- Enforce implicit single-project, explicit default, and required `--project`
  selection rules over non-closed projects.
- Reject closed default projects and ticket creation in planned or closed
  projects.
- Calculate effective priority from ticket base priority and the owning
  project's adjustment.
- Keep cross-project dependencies in one graph.

## Acceptance criteria

- Invalid project membership, defaults, namespaces, and lifecycle combinations
  produce actionable errors.
- Single-project and explicit-default inference are deterministic.
- Planned and closed projects are excluded from unfiltered actionable work.
- Human and JSON models expose base priority, adjustment, and effective priority.
- Tests cover negative adjustments, tied effective priorities, and cross-project
  dependencies.
