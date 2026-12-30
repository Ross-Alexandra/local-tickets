# RFC: Local Tickets

- Status: Proposed
- Intended implementation: zero-dependency CLI
- Configuration filename: `.local-tickets`
- Default workspace: `<project-root>/work`
- Primary command: `<project-root>/work/lt`

See [GitHub releases and version-pinned npx launchers](rfcs/0001-npx-releases.md)
for the proposed release and upgrade workflow.

## 1. Summary

Local Tickets is a lightweight, repository-local work tracker.

Projects and tickets are Markdown files with machine-readable JSON metadata. The
CLI derives priority, readiness, and blocking relationships from those files. It
can answer:

- What work exists?
- Which tasks block other tasks?
- Which tasks are currently actionable?
- What is the highest-priority unblocked task?

The work data belongs to the consuming repository and is committed with it. The
CLI implementation remains a separate repository and may be embedded, installed,
or invoked externally.

The only Local Tickets file required at the consuming repository's top level is
`.local-tickets`. Generated launchers, instructions, and ticket data live beneath
the configured workspace directory.

## 2. Goals

- Keep work tracking local, readable, and version-controlled.
- Avoid requiring a hosted ticketing service or database.
- Let humans and coding agents inspect tickets directly.
- Represent priorities and dependencies explicitly.
- Organize tickets into independently configured projects within one workspace.
- Preserve, archive, or delete completed work according to explicit policy.
- Select the highest-priority actionable task deterministically.
- Keep the consuming repository's root minimally affected.
- Support an embedded CLI repository without coupling the data format to that
  installation method.
- Remain usable if the CLI is later distributed as a package or binary.

## 3. Non-goals

The initial implementation will not provide:

- Multi-user locking or real-time synchronization.
- A hosted web interface.
- Authentication or authorization.
- Comments, notifications, or assignment workflows.
- Automatic scheduling based on task estimates.
- Compatibility with external issue trackers.
- A complex query language.

## 4. Consuming repository layout

Recommended layout:

```text
project/
├── .local-tickets
└── work/
    ├── lt
    ├── AGENTS.md
    ├── README.md
    ├── projects/
    │   ├── core.md
    │   └── experiments.md
    ├── tickets/
    │   ├── core/
    │   │   └── CORE-0001.md
    │   └── experiments/
    │       └── EXP-7K2M9P.md
    └── archive/
        ├── projects/
        └── tickets/
            └── core/
                └── CORE-0002.md
```

Responsibilities:

- `.local-tickets` identifies and configures the workspace.
- `work/lt` is the stable project-local launcher.
- `work/AGENTS.md` explains the workflow to agents operating within `work/`.
- `work/README.md` documents the workflow for humans.
- `work/projects/` contains active and planned project Markdown files.
- `work/tickets/` contains ticket Markdown files and a `.gitkeep` placeholder.
- `work/archive/` contains entities moved by archive retention policies and is
  created only when needed.

Nothing automatically creates or modifies a root-level `AGENTS.md`.

Users who want stronger agent discovery may manually add this optional root
instruction:

```md
Project work is tracked under `work/`; see `work/AGENTS.md` and use `./work/lt`.
```

## 5. Configuration

The root configuration is JSON:

```json
{
  "schemaVersion": 1,
  "directory": "work",
  "groupTicketsByProject": true,
  "retention": {
    "tickets": {
      "strategy": "archive"
    },
    "projects": {
      "strategy": "preserve"
    }
  }
}
```

Project definitions and project-specific settings live in Markdown documents,
not in the root configuration. The root file configures only the workspace and
cross-entity behavior such as retention.

The optional boolean `groupTicketsByProject` defaults to `true`. New tickets
go in `tickets/<project-id>/` unless the setting is `false`, which places them
directly in `tickets/`. Both layouts remain readable. Changing the setting
leaves existing files in place until `clean` reconciles their locations.
The same rule applies under the configured ticket archive root. For example,
`archive/tickets/core/CORE-0002.md` becomes `archive/tickets/CORE-0002.md` when
flattening. Project archives stay flat.

Omitted ticket retention defaults to `archive`. Omitted project retention
defaults to `preserve`.
Strategy-specific fields which do not apply to the selected policy are rejected
rather than silently ignored.

### Path requirements

`directory` must:

- Be relative to the project root.
- Name a direct child of the project root.
- Not contain `..`.
- Not resolve through a symlink to somewhere outside the project.
- Not be the project root itself.

Projects and tickets are stored in the fixed `projects/` and `tickets/`
subdirectories of the configured workspace. Configured archive directories must
also resolve beneath the workspace and must not overlap active entity
directories.

The initial implementation should keep configuration small. Additional settings
should only be introduced when they represent actual project-level variation.

## 6. Project-root discovery

Root discovery must depend on the caller's context, not the CLI's installation
location.

Resolution order:

1. An explicit `--root <path>`.
2. Search upward from the current working directory for `.local-tickets`.
3. If no configuration exists, use the current Git worktree root.
4. Fail with a useful message if no project root can be determined.

The embedded CLI may itself be inside another Git repository. Therefore, the CLI
must not use its executable path to determine the target project.

The generated `work/lt` launcher should pass the project root explicitly,
removing ambiguity:

```text
work/lt
  └── local-tickets --root <parent-of-work> ...
```

Direct invocation from an embedded checkout remains possible:

```sh
node path/to/local-tickets/dist/cli.js --root . ticket next
```

## 7. Project format and lifecycle

Projects are first-class Markdown resources. Their metadata contains the
settings previously held in root configuration, while their Markdown body
records purpose, scope, completion criteria, and an eventual closing summary.

```md
<!-- local-tickets-project
{
  "id": "core",
  "title": "Core implementation",
  "status": "active",
  "default": true,
  "priorityAdjustment": 0,
  "identifiers": {
    "strategy": "sequential",
    "prefix": "CORE",
    "padding": 4
  },
  "createdAt": "2026-12-21T18:00:00Z"
}
-->

# Core implementation

Implement the main Local Tickets workflows.

## Completion criteria

- Tickets can be created, prioritized, blocked, and completed.
- The dependency graph remains valid after every mutation.
```

Required project metadata is:

- `id`: Stable project ID used by `--project` and stored on tickets.
- `title`: Nonblank string used as the project title by the CLI.
- `status`: One of `planned`, `active`, or `closed`.
- `default`: Optional boolean; omitted is equivalent to `false`.
- `priorityAdjustment`: Integer added to ticket priority; defaults to `0`.
- `identifiers`: Identifier-generation settings for tickets in the project.
- `createdAt`: ISO 8601 timestamp.
- `closedAt`: Required ISO 8601 timestamp when status is `closed`.

`project add` and `init` write the project title to metadata and use it for the
initial Markdown heading when generating a project document. The CLI reads the
metadata title. If a manual edit makes the two differ, rendered Markdown
displays the body’s heading and the CLI displays the metadata title. Use
`edit-title project ID "New title"` to update both together. If the body
lacks a leading title heading, the command inserts one.

The lifecycle is `planned` to `active` to `closed`. A closed project may be
reopened to `active`. Closing is explicit and requires every ticket in the
project to be terminal (`done` or `cancelled`); completing the final ticket does
not implicitly close the project. A closed project cannot be the default or
accept new tickets.

If exactly one non-closed project exists, it is implicitly the default. With
multiple non-closed projects, at most one may set `default` to `true`; if none
does, ticket creation must specify `--project`. The default only affects
creation. Unfiltered read commands consider every active project, while planned
and closed projects are available through explicit filters.

Project identifier prefixes must be unique among projects. Validation must
reject any combination which cannot keep generated identifiers in distinct
workspace-wide namespaces.

## 8. Ticket format

Each ticket is a Markdown document beginning with JSON metadata in an HTML
comment:

```md
<!-- local-tickets
{
  "id": "CORE-0002",
  "title": "Add document autosave",
  "project": "core",
  "status": "open",
  "priority": 1,
  "blockedBy": ["CORE-0001"],
  "createdAt": "2026-12-20T18:30:00Z"
}
-->

# Add document autosave

Persist editor changes after a short debounce.

## Acceptance criteria

- Changes survive application restart.
- Failed writes are surfaced to the user.
```

HTML comments preserve normal Markdown rendering while remaining straightforward
to parse without a YAML dependency.

### Required metadata

- `id`: Stable, workspace-unique identifier.
- `title`: Nonblank string used as the ticket title by the CLI.
- `project`: Configured project ID which owns the ticket.
- `status`: Current workflow state.
- `priority`: Non-negative integer; lower values are more important.
- `blockedBy`: Array of ticket IDs.
- `createdAt`: ISO 8601 timestamp.

`ticket add` writes the supplied title to metadata and uses it for the initial
Markdown heading. The CLI always reads the metadata title. If a manual edit
makes the two differ, rendered Markdown displays the body’s heading and the CLI
displays the metadata title. Use `edit-title ticket ID "New title"` to update
both together. If the body lacks a leading title heading, the command inserts one.

### Statuses

Initial statuses:

- `open`: Eligible for selection when unblocked.
- `doing`: Work has started.
- `done`: Work was completed.
- `cancelled`: Work will not be completed.

A dependency is satisfied only when its status is `done`. Cancellation does not
silently unblock dependent work; the dependency must be explicitly removed or
replaced.

## 9. Ticket identifiers

Identifier generation is configured independently in each project document's
`identifiers.strategy`. Sequences and collision checks are scoped to that
project, while final ticket IDs remain unique across the entire workspace.

### Sequential

`sequential` is the default and produces approachable, monotonically increasing
identifiers:

```text
CORE-0001
CORE-0002
CORE-0003
```

The next value is one greater than the largest existing sequential identifier in
the selected project. `prefix` defaults to `LT`, and `padding` defaults to `4`.
This strategy is optimized for the expected solo-developer workflow.

Sequential identifiers can collide when separate branches independently create
the same next ticket. The CLI must detect duplicates during validation, but it
does not need to optimize the default workflow around a currently hypothetical
multi-writer use case.

### Numeric

`numeric` generates a random fixed-length numeric suffix:

```text
NUM-482917
```

The generated value must be checked against existing tickets before use. Its
length is configurable and defaults to `6`.

### Alphanumeric

`alphanumeric` generates a random fixed-length uppercase base32 suffix:

```text
EXP-7K2M9P
```

The alphabet should omit easily confused characters where practical. The
generated value must be checked against existing tickets before use. Its length
is configurable and defaults to `6`.

All strategies accept a configurable prefix. Users may also supply an explicit
identifier when creating a ticket. Strategy-specific configuration must be
validated, and settings which do not apply to the chosen strategy must be
rejected rather than silently ignored. Changing a project's identifier settings
affects new tickets only; existing IDs remain stable. Moving a ticket to another
project must not implicitly rename it.

## 10. Dependency semantics

A ticket is ready when:

- Its status is `open`.
- Every ID in `blockedBy` exists.
- Every blocking ticket has status `done`.

The `blocks` relationship is derived by reversing `blockedBy`; it is not stored
separately. Dependencies may cross project boundaries and participate in the
same workspace-wide graph.

The following are invalid:

- Missing dependency targets.
- Self-dependencies.
- Dependency cycles.
- Duplicate ticket IDs.
- Unknown project IDs.
- Duplicate entries within `blockedBy`.
- Invalid statuses or priorities.
- Malformed metadata.

Commands which mutate tickets should validate the complete graph before
committing their changes to disk.

## 11. Priority and selection

Priority is a non-negative integer:

```text
0  urgent
1  high
2  normal
3  low
```

The labels are documentation conveniences; the stored value remains numeric.
This stored value is the ticket's base priority. Its effective priority is:

```text
effective priority = ticket priority + project priorityAdjustment
```

`priorityAdjustment` is an integer and may be negative. A positive adjustment
makes a project's work less urgent relative to tickets with the same base
priority; a negative adjustment promotes it. Human and JSON output must expose
the base priority, project adjustment, and effective priority so selection never
appears mysterious.

`ticket next` selects among ready, `open` tickets using:

1. Lowest effective priority.
2. Oldest `createdAt`.
3. Lexicographically smallest ID.

This makes selection deterministic.

Tickets with status `doing` are not returned by `ticket next`. They can be shown
separately through `ticket list --doing` or a future `ticket current` command.

## 12. CLI proposal

Invoking the CLI without a command or with `--help` lists registered commands
and their descriptions. `ticket` groups ticket operations and `project` groups
project operations. `init` initializes a workspace, `validate` checks the
workspace, and `clean` reconciles retention and ticket locations. These
commands are top-level, along with `help` and `version`. `--version` is an alias
for `version`.

`<command> --help` shows help for that command. For example,
`./work/lt ticket --help` lists ticket subcommands, while
`./work/lt ticket next --help` shows usage and options for ticket selection.
Project commands follow the same help convention.

Core commands:

```sh
./work/lt init
./work/lt validate
./work/lt clean

./work/lt ticket add "Add document autosave" --project core
./work/lt ticket show CORE-0002
./work/lt ticket list
./work/lt ticket next
./work/lt ticket start CORE-0002
./work/lt ticket done CORE-0002
./work/lt ticket cancel CORE-0002
./work/lt ticket reopen CORE-0002
./work/lt ticket priority CORE-0002 1
./work/lt ticket block CORE-0002 --on CORE-0001
./work/lt ticket unblock CORE-0002 --from CORE-0001
./work/lt ticket graph

./work/lt project add core
./work/lt project show core
./work/lt project list
./work/lt project start core
./work/lt project close core
./work/lt project reopen core
```

Useful filters:

```sh
./work/lt ticket list --ready
./work/lt ticket list --blocked
./work/lt ticket list --doing
./work/lt ticket list --status done
./work/lt ticket list --project core
./work/lt ticket next --project experiments
./work/lt project list --planned
./work/lt project list --closed
./work/lt project list --all
./work/lt ticket list --json
./work/lt ticket next --json
```

On `ticket list` and `ticket next`, `--project` filters results to the selected
project. Both commands consider all projects by default. On `ticket add`, an
omitted project resolves through the single-project or explicit-default rules.
If neither rule supplies a project, the caller must pass `--project`.

Machine-readable output is important for agents and future integrations.

## 13. Graph output

`ticket graph` draws a Unicode dependency tree when stdout is a terminal.
Roots and siblings appear in ID order. The first occurrence of each ticket
expands its dependents. Later occurrences reference the same ticket.
The ASCII format substitutes plain connectors and state markers.

Redirected or piped output defaults to Mermaid. An explicit format takes
precedence in either environment.

```mermaid
flowchart LR
  A["CORE-0001: Define persistence format"]
  B["EXP-7K2M9P: Prototype autosave"]
  A --> B
```

The direction of an edge means:

```text
blocking ticket → dependent ticket
```

Recommended formats:

```sh
./work/lt ticket graph
./work/lt ticket graph --format terminal
./work/lt ticket graph --format ascii
./work/lt ticket graph --format mermaid
./work/lt ticket graph --format json
```

DOT output may be added later if there is demand.

Graph output should visually distinguish:

- Projects.
- Ready work.
- Blocked work.
- Work in progress.
- Completed work.
- Invalid or missing dependencies.

## 14. Retention and completion

Tickets and projects have independent retention policies. Each policy supports
`preserve`, `archive`, and `delete`:

```json
{
  "retention": {
    "tickets": {
      "strategy": "archive",
      "directory": "archive/tickets"
    },
    "projects": {
      "strategy": "preserve"
    }
  }
}
```

`preserve` leaves the terminal entity in its normal directory but excludes it
from default views. `archive` moves it beneath its configured workspace-relative
directory while keeping it indexed, queryable, and available to dependency and
project validation. The default archive directories are `archive/tickets` and
`archive/projects`.

`delete` permanently removes the entity. Deleting a terminal ticket is a
validated graph mutation:

1. Load and validate the complete graph.
2. Require the ticket to be `done`.
3. Use the reverse-dependency index to find every `blockedBy` reference.
4. Remove that reference from every dependent ticket.
5. Validate the proposed graph without the deleted ticket.
6. Atomically rewrite affected dependents.
7. Delete the terminal ticket last.

Writing dependents before deleting the terminal ticket makes partial failure
safe and retryable: removing a reference to an already satisfied dependency does
not change readiness, and the ticket remains available until cleanup succeeds.

A cancelled ticket is terminal but does not satisfy its dependents. It may be
deleted only when no ticket references it. Otherwise its deletion remains
pending until those dependencies are explicitly removed or replaced; retention
must not silently turn cancellation into successful completion.

Project retention is applied only by explicit `project close`; the final ticket
does not close or remove its project automatically. Deleting a project requires
that it be closed and that no retained or archived tickets still reference it.
Therefore project `delete` is incompatible with ticket `preserve` or `archive`
unless all of that project's tickets have been explicitly purged first.

CLI-driven completion applies retention immediately. Manual metadata edits
cannot trigger filesystem actions, so the workspace-level `validate` reports
tickets and projects with pending retention. Mixed layouts are valid.
Preview cleanup before applying it, especially after upgrading.

```sh
./work/lt clean --dry-run
./work/lt clean
```

Cleanup checks incoming archive destinations and layout moves together
before applying retention. It then reorganizes regular and archived tickets
within their respective roots in ID order. The default groups tickets by
project, including preserved history. Set `groupTicketsByProject` to `false`
to flatten both locations. Preview performs the same planning without
changing files. Moves preserve names and contents. Project documents stay
in their existing layout. Links in other documents may need manual updates.

Default commands hide done and cancelled tickets and closed projects regardless
of physical retention. `--all`, status filters, and archive-aware commands expose
preserved or archived history.

## 15. Initialization

A typical embedded setup would be:

```sh
git submodule add <local-tickets-url> <chosen-tool-location>
node <chosen-tool-location>/dist/cli.js --root . init --embedded <chosen-tool-location>
git add .local-tickets work/
```

`init` creates:

```text
.local-tickets
work/
├── lt
├── AGENTS.md
├── README.md
├── projects/
└── tickets/
    └── .gitkeep
```

It must:

- Avoid changing root `AGENTS.md`.
- Avoid overwriting existing files without explicit approval.
- Be safe to run repeatedly.
- Validate an existing configuration.
- Create an initial project document or collect enough information to do so.
- Record or generate a portable launcher for the chosen installation.
- Print any optional root-level integration instructions instead of applying
  them.

### Launcher behavior

The launcher provides a stable command even if the underlying installation
changes:

```sh
./work/lt ticket next
```

Its implementation may delegate to:

- An embedded repository.
- A command available on `PATH`.
- A package runner.
- A future compiled binary.

Regenerating the launcher must not affect ticket data.

## 16. CLI distribution

Distribution and ticket storage are intentionally independent.

### Recommended initial approach

During early development, use the Local Tickets repository as an embedded Git
submodule. This provides:

- A pinned implementation revision.
- Source availability for agents and contributors.
- Reproducibility across machines.
- A clear update mechanism.

A formal submodule requires a root-level `.gitmodules` file. This is standard Git
metadata but is technically an additional root file. If the "only
`.local-tickets` at the root" rule is absolute, submodules cannot satisfy it.

### Alternative: raw nested clone

A raw nested clone avoids `.gitmodules`, but the parent must ignore it through
one of:

- A committed `.gitignore` rule.
- A local `.git/info/exclude` rule.
- Placement outside the parent repository.

This is less reproducible and makes fresh project clones incomplete. It is
suitable for personal development, but not the recommended published
integration.

### Longer-term distribution

Once stable, the preferred default may become:

- An npm package, if Node remains an accepted prerequisite.
- A self-contained native binary.
- A package-manager installation.

Embedded repositories should remain supported because the CLI's root discovery
does not depend on its installation method.

### Licensing

The Local Tickets implementation is source-available under the Sustainable Use
License 1.0 (`SUL-1.0`). Personal, noncommercial, and internal business use is
permitted, including using Local Tickets as development tooling for commercial
software. Commercial redistribution, resale, white-label distribution, or
offering the tool as a product requires separate permission from the licensor.

The canonical license text lives in `LICENSE.md`. Package metadata must declare
`SUL-1.0`, and every published artifact must include the license. Licensing and
copyright notices must remain intact. User-authored tickets, projects, and other
work-product output are not part of the Local Tickets implementation merely
because the CLI created or modified them.

## 17. Agent behavior

`work/AGENTS.md` should tell agents to:

- Use `./work/lt ticket next` to select work.
- Use `./work/lt ticket` subcommands for ticket metadata mutations where possible.
- Read the full ticket before beginning.
- Run `./work/lt validate` after manual ticket edits.
- Mark work `doing` before implementation.
- Mark it `done` only after its acceptance criteria are satisfied.
- Add newly discovered work as separate tickets rather than silently expanding
  scope.

Nested instructions are slightly less discoverable than root instructions. This
is accepted in exchange for avoiding forced root-level instruction changes.

## 18. Implementation approach

The first implementation is a strict TypeScript CLI targeting Node 22 or newer.
TypeScript and Node type definitions are development dependencies; emitted
JavaScript has no third-party runtime dependencies.

Source uses ES modules and is compiled before execution. The package executable
points to emitted JavaScript under `dist/`; production and installed workflows
must not require a TypeScript runtime loader.

Tests are authored in TypeScript and run with Jest through `ts-jest` configured
to emit ESM. TypeScript separately type-checks both production and test sources,
so Jest transformation is not treated as type validation. Jest APIs are imported
from `@jest/globals` instead of installed as ambient global types. Because Jest's
ESM execution relies on Node's VM-modules support, the test command must hide the
required Node flags behind a cross-platform repository script.

ESLint uses flat configuration with `@eslint/js`, type-aware
`typescript-eslint` rules, and `eslint-plugin-jest` rules scoped to test files.
Generated output and coverage artifacts are excluded. Formatting-only lint rules
should not obscure the static-analysis rules unless a formatter is adopted
separately.

The compiler configuration must enable `strict` and should enable additional
safety checks such as `noUncheckedIndexedAccess` and
`exactOptionalPropertyTypes`. Module and module-resolution settings must match
Node ESM semantics. The repository exposes separate, composable commands for
type-checking, building, linting, testing, coverage, and the aggregate CI check.

The [CLI architecture](ARCHITECTURE.md) defines the command registry, argument
ownership, and shared extension layout.

Responsibilities should remain separated:

- Project discovery must not parse tickets.
- Project and ticket stores own their respective persistence rules.
- Ticket parsing must not perform CLI formatting.
- Graph construction must operate on parsed ticket objects.
- Selection must be a pure function over a validated graph.
- Mutation commands should write atomically through a temporary file and rename.
- Domain types must make invalid state difficult to construct without replacing
  runtime validation at filesystem and CLI boundaries.

## 19. Delivery phases

### Phase 1: Read-only core

- Strict TypeScript configuration, build, and type-check commands.
- Flat-config, type-aware ESLint and Jest test infrastructure.
- Project discovery.
- Configuration parsing.
- Project document parsing, validation, and effective-priority calculation.
- Ticket parsing.
- Workspace validation with `validate`.
- The `ticket` group with `ticket show`, `ticket list`, and `ticket next`.
- Help for command groups and their subcommands.
- JSON output.
- Automated tests.

### Phase 2: Mutations

- `init`.
- `ticket add`.
- Configurable identifier generation.
- Project-aware creation and filtering.
- Ticket status transitions with `ticket start`, `ticket done`,
  `ticket cancel`, and `ticket reopen`.
- Project creation, activation, closure, and reopening.
- `ticket priority`, `ticket block`, and `ticket unblock`.
- Atomic writes.
- Preserve, archive, and delete retention, with workspace cleanup via `clean`.

### Phase 3: Visualization and ergonomics

- Terminal, ASCII, Mermaid and JSON output through `ticket graph`.
- Generated `work/README.md`.
- Generated `work/AGENTS.md`.
- Embedded-checkout launcher generation.
- Improved diagnostics.

### Phase 4: Distribution

- Versioned releases.
- Package or binary distribution.
- Upgrade command or compatibility checks.
- Optional shell completion.

## 20. Acceptance criteria

The first useful release is complete when:

- A repository can be initialized without modifying root files other than
  `.local-tickets` and unavoidable installation metadata such as `.gitmodules`.
- Tickets remain understandable without the CLI.
- Projects remain understandable specifications without the CLI.
- Sequential identifiers are used by default, with numeric and alphanumeric
  strategies independently configurable per project.
- Single-project, explicit-default, and required-`--project` creation rules are
  enforced.
- Project membership is explicit on every ticket, and dependencies can cross
  projects.
- Projects support planned, active, closed, and reopened lifecycle transitions.
- `ticket next` deterministically selects the unblocked task with the lowest
  effective priority across all projects, or within a requested project.
- Blocking relationships can be added and removed safely.
- Missing dependencies and cycles are detected.
- Ticket and project retention can be configured independently as preserve,
  archive, or delete.
- Ticket deletion removes reverse dependency references through a validated,
  retry-safe mutation.
- Closed projects disappear from default views while preserved or archived
  project history remains queryable.
- `ticket graph` draws dependency trees and generates Mermaid and JSON graphs.
- Group help lists subcommands, and subcommand help shows the full invocation.
- The CLI works when its implementation is inside a nested Git repository.
- The stable command is `./work/lt`, regardless of the underlying installation
  method.
- Humans and agents receive clear instructions under `work/`.
- The complete workflow is covered by Jest tests.
- Strict type-checking, ESLint, Jest, compilation, and the emitted Node executable
  pass in CI.
- Package metadata declares `SUL-1.0`, and packed artifacts contain `LICENSE.md`.

## 21. Decision summary

The proposal adopts:

- `.local-tickets` as the singular root integration file.
- `work/` as the default workspace.
- `work/projects/` for first-class project specifications and lifecycle state.
- `work/tickets/` for Markdown tickets.
- `work/lt` as the stable launcher.
- `ticket` and `project` command groups, with workspace-wide `init`,
  `validate`, and `clean` at the top level.
- `work/AGENTS.md` rather than automatic root instruction changes.
- JSON metadata embedded in Markdown comments.
- Explicit project membership with project-scoped identifier configuration in
  project Markdown files.
- Sequential identifiers by default, with numeric and alphanumeric strategies
  available independently per project.
- Numeric base priority, additive project priority adjustments, and explicit
  `blockedBy` dependencies across projects.
- Deterministic selection of ready work.
- Independent preserve, archive, and delete retention for tickets and projects.
- A distribution-independent CLI architecture.
- Strict TypeScript source compiled to dependency-free Node ESM JavaScript.
- Flat-config ESLint and TypeScript-aware Jest testing as development tooling.
- Sustainable Use License 1.0 (`SUL-1.0`) for the implementation and published
  artifacts.
- An embedded submodule as the recommended initial installation, with package or
  binary distribution left open for later.
