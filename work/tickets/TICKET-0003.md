<!-- local-tickets
{
  "id": "TICKET-0003",
  "project": "tickets",
  "status": "open",
  "priority": 0,
  "blockedBy": ["SETUP-0002", "TICKET-0002"],
  "createdAt": "2026-12-20T20:00:05Z"
}
-->

# Implement validation and read-only CLI commands

Connect project discovery, ticket loading, and graph analysis to the first useful
CLI workflow.

## Scope

- Implement `validate`, `show`, `list`, and `next`.
- Support the RFC-defined `list` filters for ready, blocked, doing, and status.
- Support `--project` filtering without changing the default all-project view.
- Implement deterministic `next` selection by effective priority, creation time,
  and ID.
- Provide concise human-readable output and stable `--json` output.
- Define useful exit behavior when there are no ready tickets.

## Acceptance criteria

- `next` returns the ready open ticket with the lowest effective priority
  deterministically.
- `doing`, `done`, `cancelled`, and blocked tickets are excluded from `next`.
- `list` filters compose consistently and do not bypass validation.
- `validate` succeeds for this bootstrapped backlog.
- JSON output is documented and covered by compatibility-oriented tests.
- Human and JSON output expose project, base priority, project adjustment, and
  effective priority.
- End-to-end tests exercise commands from both root and nested directories.
