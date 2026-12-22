# CLI architecture

The CLI uses a static command registry. Each command owns its argument
definition and handler, and shared workspace and domain code lives in
`src/extensions/`.

## Source layout

```text
src/
├── cli.ts
├── cli.dispatch.test.ts
├── cli.test.ts
├── arguments.ts
├── commands/
│   ├── index.ts
│   ├── next/
│   │   ├── index.ts
│   │   ├── arguments.ts
│   │   └── extensions.ts
│   └── project/
│       ├── index.ts
│       └── list/
│           ├── index.ts
│           └── arguments.ts
└── extensions/
    ├── config.ts
    ├── project-root.ts
    └── graph.ts
```

The tree shows the target layout. Add each module when it has a caller.

Place `*.test.ts` files beside the source files they exercise. Type-checking
includes these tests. The production build and coverage totals exclude the
test files themselves.

- `src/cli.ts` is the executable entry point. Its private dispatcher selects
  and runs the handler. The entry point supplies the process output streams
  and sets the exit status. Dispatch tests invoke the entry point with a
  test-local command registry.
- `src/arguments.ts` parses global options such as `--root`, help, and version
  before the command name. It returns the command name and remaining tokens
  for dispatch. Help and version are registered commands. Global flags resolve
  to those entries, and command help uses usage and descriptions from the registry.
- `src/commands/index.ts` explicitly registers the top-level commands. Use
  the registry for command lookup and top-level help. A command group such as
  `project` can register and dispatch its own subcommands.
- A command's `index.ts` binds its argument definition to its handler. Its
  `arguments.ts` defines command-specific options and parses and validates
  positionals. Command-private helpers can live alongside those files.
- `src/extensions/` contains reusable code such as project discovery,
  configuration, document storage, and the dependency graph. Shared modules
  are independent of command registration and CLI output.

## Registration and argument types

Register each command with a static import. A generic command definition
helper binds the argument definition to a handler whose input type follows
from that definition. The registry can then dispatch each entry through the
same interface, such as `run(rawArgs, context)`. Keep parsing and invocation
together so TypeScript can check that each handler receives its own parsed
arguments. Command-local definitions can reuse option names with different
meanings. Handlers write to the supplied stdout and stderr writers and return
an exit code. The parser reports usage errors separately from handler output.

TypeScript infers types from the imports it can see at compile time.
Scanning directories at runtime would discover modules only after compilation.
If a caller needs a union of parsed invocations, derive a discriminated union
from the statically imported definitions. If automatic registration becomes
worthwhile, a build step could generate the static import list.

## Extension setup

A command can add a local `extensions.ts` to compose the shared services it
needs. For example, `next` can resolve the workspace, load its documents, and
construct a validated dependency graph before selecting a ticket. The
handler calls this setup after its arguments have passed validation. Keep
module imports free of workspace I/O so help, version, and argument errors
work even outside a workspace. Commands with no service setup can omit their
local `extensions.ts`.

See [RFC §18](rfc.md#18-implementation-approach) for domain boundaries and
[SETUP-0001](work/tickets/SETUP-0001.md) for the CLI foundation.
