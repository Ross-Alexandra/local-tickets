<!-- local-tickets
{
  "id": "TICKET-0006",
  "title": "Implement priority and dependency mutation commands",
  "project": "tickets",
  "status": "done",
  "priority": 1,
  "blockedBy": [
    "TICKET-0003",
    "TICKET-0004"
  ],
  "createdAt": "2026-12-20T20:00:08Z"
}
-->

# Implement priority and dependency mutation commands

Add graph-changing commands while ensuring every accepted mutation leaves the
complete backlog valid.

## Scope

- Implement `ticket priority <id> <value>`.
- Implement `ticket block <id> --on <dependency>`.
- Implement `ticket unblock <id> --from <dependency>`.
- Reject missing tickets, duplicate edges, self-dependencies, and introduced
  cycles before writing.
- Preserve document bodies and unrelated metadata.
- Return updated readiness information after a mutation.

## Acceptance criteria

- Valid priority and dependency changes persist atomically.
- Invalid graph changes produce no filesystem modifications.
- Adding or removing a dependency immediately affects `ticket next` and
  `ticket list --ready`.
- Dependencies work across project boundaries.
- Dependency direction is unambiguous in help text and command output.
- End-to-end tests cover cycle prevention, missing edges, and readiness changes.
