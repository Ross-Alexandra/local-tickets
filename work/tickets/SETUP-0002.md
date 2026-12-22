<!-- local-tickets
{
  "id": "SETUP-0002",
  "title": "Implement project discovery and configuration",
  "project": "setup",
  "status": "done",
  "priority": 0,
  "blockedBy": ["SETUP-0001"],
  "createdAt": "2026-12-20T20:00:02Z"
}
-->

# Implement project discovery and configuration

Implement the root-resolution and `.local-tickets` configuration rules. Keep
project discovery independent from the location of the CLI executable so an
embedded checkout can target its parent repository.

Place discovery and configuration in shared extensions following the
[CLI architecture](../../ARCHITECTURE.md). Commands can compose them in their
local extension setup.

## Scope

- Support explicit `--root`, upward `.local-tickets` discovery, and Git-root
  fallback in the RFC-defined order.
- Parse and validate `schemaVersion`, `directory`, and independent ticket and
  project retention settings.
- Enforce the workspace path containment and direct-child rules.
- Return a normalized project context for other modules to consume.
- Produce actionable errors for missing roots and invalid configuration.

## Acceptance criteria

- Discovery works from the project root and nested project directories.
- Explicit `--root` takes precedence over ambient discovery.
- An embedded Git repository does not incorrectly become the target when an
  explicit parent root or parent configuration applies.
- Absolute, escaping, symlink-escaping, and non-direct-child workspace paths are
  rejected.
- Preserve, archive, and delete strategies and their workspace-relative archive
  paths are validated without parsing domain documents.
- Tests cover configured projects, configuration-free Git projects, worktrees,
  nested repositories, and failure cases.
