<!-- local-tickets
{
  "id": "TICKET-0003",
  "title": "Implement validation and read-only CLI commands",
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

- Implement workspace-wide `validate` as a top-level command.
- Register the `ticket` command group with `ticket show`, `ticket list`, and
  `ticket next`.
- Support help for the group and individual subcommands using the same command
  registry as dispatch. Make nested help reusable by the `project` group.
- Support the RFC-defined `ticket list` filters for ready, blocked, doing, and
  status.
- Support `--project` filtering without changing the default all-project view.
- Implement deterministic `ticket next` selection by effective priority,
  creation time, and ID.
- Provide concise human-readable output and stable `--json` output.
- Define useful exit behavior when there are no ready tickets.

## Acceptance criteria

- `ticket next` returns the ready open ticket with the lowest effective priority
  deterministically.
- `doing`, `done`, `cancelled`, and blocked tickets are excluded from
  `ticket next`.
- `ticket list` filters compose consistently and do not bypass validation.
- `validate` succeeds for this bootstrapped backlog.
- Top-level help lists the `ticket` group, `ticket --help` lists its
  subcommands, and `ticket next --help` shows the full invocation and options.
- End-to-end tests cover grouped dispatch and unknown ticket subcommands.
- JSON output is documented and covered by compatibility-oriented tests.
- Human and JSON output expose project, base priority, project adjustment, and
  effective priority.
- End-to-end tests exercise commands from both root and nested directories.
