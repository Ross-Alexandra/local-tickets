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
│   ├── ticket/
│   │   ├── index.ts
│   │   └── next/
│   │       ├── index.ts
│   │       ├── arguments.ts
│   │       └── extensions.ts
│   └── project/
│       ├── index.ts
│       └── list/
│           ├── index.ts
│           └── arguments.ts
└── extensions/
    ├── config/
    │   ├── index.ts
    │   ├── index.test.ts
    │   ├── project-context.ts
    │   ├── config.ts
    │   ├── paths.ts
    │   └── types.ts
    ├── project-root/
    │   ├── index.ts
    │   ├── resolution.ts
    │   ├── config.ts
    │   └── types.ts
    ├── documents/
    │   ├── index.ts
    │   ├── store.ts
    │   ├── parser.ts
    │   ├── serializer.ts
    │   ├── atomic-write.ts
    │   ├── config.ts
    │   ├── timestamp.ts
    │   └── types.ts
    ├── tickets/
    │   ├── index.ts
    │   ├── index.test.ts
    │   ├── store.ts
    │   ├── parser.ts
    │   ├── config.ts
    │   └── types.ts
    └── graph/
        └── index.ts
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
  to those entries. Help resolves the full command path through the registries
  and uses the selected entry’s usage and description.
- `src/commands/index.ts` explicitly registers the top-level commands. Use
  the registry for command lookup and top-level help. The `ticket` and
  `project` groups each register and dispatch their own subcommands. Group
  help lists those entries. Subcommand help shows the full invocation, such
  as `local-tickets ticket next`.
- `completion bash` walks the same registry at command execution time.
  It combines subcommand names, command options and global flags into a
  standalone Bash script. Tab completion runs entirely in the shell without
  loading a workspace or starting Node.js.
- A command's `index.ts` binds its argument definition to its handler. Its
  `arguments.ts` defines command-specific options and parses and validates
  positionals. Command-private helpers can live alongside those files.
- `src/extensions/` contains reusable code such as project discovery,
  configuration, document storage, and the dependency graph. Shared modules
  are independent of command registration and CLI output.
- `src/extensions/documents/` reads Markdown files in filename order, parses
  and serializes leading metadata comments, renders literal title headings,
  and writes complete documents atomically. It handles portable filenames and
  prepares safe replacement paths for stored documents. Ticket and project code
  supplies the metadata marker, validates its fields, and chooses which
  directories and files to use.
- `src/extensions/tickets/` reads flat files and project directories under
  the regular ticket root and the configured ticket archive. `paths.ts`
  resolves destinations for both roots. `layout.ts` checks incoming archive
  destinations together with layout moves before cleanup applies retention.
- `src/extensions/workspace/` assembles the validated project catalog and
  ticket graph, coordinates ticket and project lifecycle writes, and applies
  retention after terminal transitions. The retention coordinator uses the
  same catalog and graph for pending retention, cleanup previews, and validated
  archive and deletion operations.
- [The template manifest](src/extensions/templates/config.ts) registers
  source paths and required placeholders for initialization and completion.
  Add each source under `src/extensions/templates/templates/<feature>/`
  with a `.template` suffix. Call `renderTemplate` with the registered entry
  and its named values. Static templates take no values. Substitution runs
  once, so callers own any shell quoting and indentation of inserted text.
  The build copies this directory into the package. Rendering returns text
  and leaves the destination to the caller.
- [The initialization manifest](src/extensions/initialization/config.ts)
  lists the directories and files that `init` manages. The planner checks
  each file's policy before applying any changes. To add a workspace guide,
  declare its destination `path`, `FilePolicy.replaceWithApproval` and a
  `render` function that supplies the workspace values to `renderTemplate`.
  The CLI derives `--replace` help and validation
  from the destination paths.

## Extension layout

Use a named directory for an extension. A trivial extension with one small,
self-contained responsibility can use a single file.

- Define the public interface in `index.ts` with explicit named re-exports.
  Re-export the functions, types, and constants that other modules need.
- Name implementation files for their responsibilities. For example,
  `config/project-context.ts` loads the resolved workspace configuration and
  `tickets/store.ts` loads ticket documents using `tickets/parser.ts`.
- Define the extension's core types in `types.ts` when it has types to define.
- Put extension defaults and constants in `config.ts`, including file-format
  markers, parser patterns, and defaults for omitted metadata fields. When an
  implementation plan names an extension's modules, include `config.ts` if the
  extension will define any of these values.
- Group supporting logic in sibling files named for the responsibility they
  own. For example, `config/paths.ts` keeps containment, symlink resolution,
  and archive overlap rules together. Keep small helpers next to their
  caller when reading them together makes the workflow easier to follow.
- Keep error types with the logic that owns the failure. A small error used
  within one file can live there. Use a responsibility-specific sibling such
  as `path-errors.ts` when several files throw or catch the same error or its
  messages warrant their own file. Re-export an error through `index.ts` when
  callers outside the extension need to catch it. Put common error handling
  in a shared module when multiple extensions need the same behavior.

Import a directory extension from outside that directory by its explicit
`index.ts` path. This applies to commands, tests outside the directory, and
other extensions. Within the directory, import sibling files directly.
ESLint checks this boundary for static imports, re-exports, type imports,
and dynamic imports with literal paths.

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
needs. For example, `ticket next` can resolve the workspace, load its documents,
and construct a validated dependency graph before selecting a ticket. The
handler calls this setup after its arguments have passed validation. Keep
module imports free of workspace I/O so help, version, and argument errors
work even outside a workspace. Commands with no service setup can omit their
local `extensions.ts`.

See [RFC §18](rfc.md#18-implementation-approach) for domain boundaries and
[SETUP-0001](work/archive/tickets/setup/SETUP-0001.md) for the CLI foundation.
