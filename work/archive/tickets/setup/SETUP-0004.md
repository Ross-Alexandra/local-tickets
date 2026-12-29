<!-- local-tickets
{
  "id": "SETUP-0004",
  "title": "Complete release hardening and RFC acceptance",
  "project": "setup",
  "status": "done",
  "priority": 2,
  "blockedBy": [
    "TICKET-0007",
    "PROJECT-0004",
    "SETUP-0003"
  ],
  "createdAt": "2026-12-20T20:00:12Z"
}
-->

# Complete release hardening and RFC acceptance

Run the implemented tool against this dogfooded backlog, close documentation
gaps, and prepare the first versioned release without prematurely committing to
a native-binary distribution channel.

## Scope

- Replace the bootstrapped launcher and workspace guidance with generated,
  production versions while preserving ticket content.
- Run every RFC acceptance scenario against a fixture and this repository.
- Cover single-project inference, explicit defaults, required project selection,
  cross-project dependencies, and effective-priority ordering.
- Cover project lifecycle and independent preserve, archive, and delete
  retention, including reverse-reference cleanup.
- Document installation, configuration, ticket format, commands, JSON schemas,
  embedded use, and upgrade expectations.
- Define semantic versioning and publishable package metadata.
- Verify package metadata declares `SUL-1.0` and every distributable artifact
  contains the canonical `LICENSE.md`.
- Publish compiled JavaScript and the executable mapping without requiring a
  TypeScript loader or compiler at runtime.
- Add CI coverage for strict type-checking, ESLint, Jest, compilation, supported
  Node versions, and the complete test suite.
- Record native binary, shell completion, and additional package-manager work as
  future tickets rather than expanding the first release.

## Acceptance criteria

- `./work/lt validate` succeeds on this backlog.
- `./work/lt ticket next`, filtered `ticket list` calls, grouped mutations, and
  both `ticket graph` formats pass an end-to-end acceptance suite.
- A clean fixture repository can initialize and complete a representative ticket
  lifecycle using only documented commands.
- Public documentation agrees with actual help and JSON output.
- The repository can produce a versioned, installable Node package with no
  runtime dependencies.
- The packed package contains the required emitted JavaScript and source maps,
  excludes development-only TypeScript inputs where appropriate, and runs in a
  clean Node 22 environment.
- The packed package contains `LICENSE.md`, and its metadata reports `SUL-1.0`.
- Every acceptance criterion in the RFC is either demonstrated or linked to a
  clearly identified follow-up decision.
