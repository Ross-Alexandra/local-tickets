# Local Tickets

Local Tickets is a repository-local CLI for tracking work in Markdown files.
See [the RFC](rfc.md) for the design, [the CLI architecture](ARCHITECTURE.md)
for source layout and command registration, and [the backlog](work/README.md)
for implementation work.

## Run the CLI from a checkout

Use the latest patch release of Node.js 22 or a newer supported LTS release, then run:

```sh
npm ci
npm run build
node dist/cli.js --help
node dist/cli.js version
```

On Unix-like systems, you can also run `./dist/cli.js` directly. To see TypeScript
locations in stack traces, run the CLI with `node --enable-source-maps dist/cli.js`.

See [Code quality](CODE_QUALITY.md) for exported API documentation and CLI
conventions.

## Validate and read tickets

```sh
node dist/cli.js validate
node dist/cli.js ticket --help
node dist/cli.js ticket show TICKET-0003
node dist/cli.js ticket list --ready --status open
node dist/cli.js ticket next --project tickets --json
```

The CLI discovers the workspace from the current directory. Pass
`--root PATH` before the command to select a workspace explicitly.
`validate`, `ticket show`, `ticket list`, and `ticket next` check the
workspace configuration, project catalog, and full dependency graph before
returning results.

`ticket list` and `ticket next` search across all active projects by default.
Use `--project ID` to select a specific project, including a planned or
closed one. `ticket list` shows open and doing tickets by default. The
`--ready`, `--blocked`, `--doing`, `--status`, and `--project` filters
combine with AND. Use `--status done` or `--status cancelled` to include the
corresponding terminal status. `ticket show` looks up an ID across the
workspace regardless of status.

List order and next selection use ascending effective priority, oldest
`createdAt` instant, then lexicographic ID. Only open tickets whose
dependencies are all done qualify for `ticket next`.

### JSON output and exit status

`--json` writes one newline-terminated JSON value to stdout.

| Command | JSON value |
| --- | --- |
| `validate` | Object with `valid: true` and integer counts `projects` and `tickets`. |
| `ticket list` | Array of ticket summaries in priority order. An empty list is `[]`. |
| `ticket next` | One ticket summary, or `null` when no ticket qualifies. |
| `ticket show` | One ticket summary with a `body` string containing the exact Markdown after the metadata comment. |

A ticket summary contains the strings `id`, `title`, `project`, `status`, and
`createdAt`, plus the numeric fields `priority` (base priority),
`priorityAdjustment` (project adjustment), and `effectivePriority` (their
sum). The arrays `blockedBy` and `blocks` contain dependency and dependent IDs
in lexicographic order. The `readiness` object includes a `state` of
`ready`, `blocked`, `doing`, `done`, or `cancelled`. When `state` is
`blocked`, it also includes an `unsatisfiedDependencies` array of IDs in
lexicographic order.

Successful commands exit with status `0`, including an empty list. A
`ticket next` with no ready candidate exits with status `2` and writes
`null` in JSON mode or `No ready tickets.` in human mode. Usage errors,
invalid workspaces, and unknown ticket or project IDs exit with status `1`
and write a diagnostic to stderr.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Type-check source and tests without emitting JavaScript. |
| `npm run build` | Emit the CLI and source maps into `dist/`. |
| `npm run lint` | Lint source, tests, configuration, and scripts. |
| `npm run lint:fix` | Apply available ESLint fixes. |
| `npm test` | Run Jest, including a smoke test of the compiled CLI. |
| `npm run test:watch` | Run Jest in watch mode. |
| `npm run coverage` | Print coverage and write reports to `coverage/`. |
| `npm run ci` | Run type-checking, linting, tests, and the build. |

The test scripts configure Node's VM modules for Jest automatically. Tests
can run before the build.
