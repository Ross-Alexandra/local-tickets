<!-- local-tickets-project
{
  "id": "setup",
  "title": "Set up Local Tickets",
  "status": "active",
  "priorityAdjustment": 0,
  "identifiers": {
    "strategy": "sequential",
    "prefix": "SETUP",
    "padding": 4
  },
  "createdAt": "2026-12-21T18:00:00Z"
}
-->

# Set up Local Tickets

Establish the executable codebase, workspace discovery, embedded installation,
and release foundations needed by the domain-specific projects.

The [CLI architecture](../../ARCHITECTURE.md) defines how commands are
registered and how they use shared extensions.

## Completion criteria

- The strict TypeScript CLI, build, type-check, ESLint, and Jest harnesses are
  stable.
- Package metadata and distributable artifacts apply `SUL-1.0` consistently.
- Workspace configuration and root discovery work from supported installations.
- Embedded and external installations target the intended parent repository.
- The first versioned package passes the complete RFC acceptance suite.
