<!-- local-tickets
{
  "id": "SETUP-0001",
  "title": "Establish the TypeScript CLI project foundation",
  "project": "setup",
  "status": "done",
  "priority": 0,
  "blockedBy": [],
  "createdAt": "2026-12-20T20:00:01Z"
}
-->

# Establish the TypeScript CLI project foundation

Create the strict TypeScript project targeting Node 22 described by the RFC.
Define the executable entry point, compilation boundary, command dispatch, test
harness, and development scripts so later tickets can add behavior without
reorganizing the project.

## Scope

- Add package metadata with the supported Node version, executable mapping, and
  `SUL-1.0` license identifier.
- Add TypeScript, Node type definitions, ESLint, `typescript-eslint`, Jest,
  `ts-jest`, `@jest/globals`, and Jest lint support as pinned development
  dependencies.
- Configure strict Node ESM compilation from `src/` into executable JavaScript
  under `dist/`.
- Establish the proposed source-module boundaries, without placeholder modules
  that have no behavior yet.
- Implement the static command registry, typed argument binding, and shared
  extension boundaries described in the [CLI architecture](../../ARCHITECTURE.md).
- Implement argument dispatch and consistent help, version, and error handling.
- Configure Jest to transform TypeScript through `ts-jest` as ESM while keeping
  `tsc` responsible for type-checking production and test sources.
- Import test APIs from `@jest/globals` rather than injecting ambient Jest types.
- Hide Jest's Node VM-modules requirement behind a cross-platform repository
  script that works without shell-specific environment syntax.
- Add an ESLint flat configuration using core recommended rules, type-aware
  `typescript-eslint` rules, and Jest rules scoped to tests.
- Exclude `dist/`, coverage output, and other generated artifacts from linting.
- Provide separate scripts for type-checking, building, linting, lint fixes,
  testing, test watch mode, coverage, and the aggregate CI check.
- Add repository-level contributor documentation for running the CLI and tests.

## Acceptance criteria

- The emitted CLI can be invoked from the repository checkout and prints useful
  help without a TypeScript runtime loader.
- Unknown commands and malformed global options fail with a non-zero exit code.
- A test command exercises registry dispatch with its inferred argument type.
- Runtime behavior has no third-party package dependencies.
- Package metadata identifies the repository license as `SUL-1.0`.
- Strict type-checking passes with `noUncheckedIndexedAccess` and
  `exactOptionalPropertyTypes` enabled.
- ESLint covers production, test, configuration, and repository script sources;
  TypeScript sources use type-aware rules, and the full lint run reports no
  errors.
- Jest runs TypeScript ESM tests without depending on pre-existing `dist/`
  output.
- Coverage reporting works without imposing an arbitrary initial percentage
  threshold.
- Source maps make failures traceable to TypeScript source.
- A smoke test exercises the executable entry point.
- The documented type-check, build, lint, test, coverage, and aggregate commands
  pass on Node 22.
