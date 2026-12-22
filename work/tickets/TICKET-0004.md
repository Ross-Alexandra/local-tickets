<!-- local-tickets
{
  "id": "TICKET-0004",
  "title": "Implement identifier generation and atomic ticket writes",
  "project": "tickets",
  "status": "open",
  "priority": 1,
  "blockedBy": ["SETUP-0002", "TICKET-0001", "TICKET-0002", "PROJECT-0002"],
  "createdAt": "2026-12-20T20:00:06Z"
}
-->

# Implement identifier generation and atomic ticket writes

Create the shared mutation foundation: RFC-compliant identifier strategies,
canonical serialization, and safe filesystem writes.

## Scope

- Implement project-scoped sequential identifiers as the default, including
  prefix and padding.
- Implement collision-checked numeric and uppercase base32 alphanumeric
  strategies with configurable lengths.
- Support explicitly supplied identifiers.
- Reject configuration fields that do not apply to the selected strategy.
- Serialize metadata and Markdown without losing the human-authored body.
- Write through a same-directory temporary file and atomic rename.
- Validate the resulting complete graph before replacing an existing file.

## Acceptance criteria

- Sequential generation chooses one greater than the largest matching existing
  identifier in the selected project.
- Numeric and alphanumeric generation retry collisions and honor configured
  lengths and prefixes.
- Explicit duplicate identifiers are rejected.
- Interrupted or failed writes do not corrupt the original ticket.
- Round-trip tests preserve ticket content and produce canonical metadata.
- Tests cover every identifier strategy and its invalid configurations.
- IDs remain workspace-unique and existing IDs remain stable when project
  identifier settings change.
