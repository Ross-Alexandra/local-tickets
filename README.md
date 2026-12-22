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

On Unix-like systems, you can also run `./dist/cli.js` directly. The foundation
currently provides help, version, and argument validation. To see TypeScript
locations in stack traces, run the CLI with `node --enable-source-maps dist/cli.js`.

See [Code quality](CODE_QUALITY.md) for exported API documentation and CLI
conventions.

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
