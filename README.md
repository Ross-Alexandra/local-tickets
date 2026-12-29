# Local Tickets

Local Tickets is a repository-local CLI for tracking work in Markdown files.
It is **source-available** under the [Sustainable Use License 1.0](LICENSE.md).

See [the RFC](https://github.com/Ross-Alexandra/local-tickets/blob/main/rfc.md) for the design, [the CLI architecture](https://github.com/Ross-Alexandra/local-tickets/blob/main/ARCHITECTURE.md)
for source layout and command registration, and [the backlog](https://github.com/Ross-Alexandra/local-tickets/blob/main/work/README.md)
for implementation work.

## Install a release archive

Use Node.js 22 or a newer supported LTS release. Download
[`local-tickets-0.1.0.tgz`](https://github.com/Ross-Alexandra/local-tickets/releases/download/v0.1.0/local-tickets-0.1.0.tgz)
from the GitHub release. From the download directory, install the executable
on PATH and check its version.

```sh
npm install --global ./local-tickets-0.1.0.tgz
local-tickets version
```

## Run the CLI from a checkout

Use the latest patch release of Node.js 22 or a newer supported LTS release, then run:

```sh
npm ci
npm run build
node dist/cli.js --help
node dist/cli.js version
./work/lt validate
```

On Unix-like systems, you can also run `./dist/cli.js` directly. To see TypeScript
locations in stack traces, run the CLI with `node --enable-source-maps dist/cli.js`.

See [Code quality](https://github.com/Ross-Alexandra/local-tickets/blob/main/CODE_QUALITY.md) for exported API documentation and CLI
conventions.

## Shell completion

Local Tickets supports Bash. Enable completion for the current Bash session
with the installed executable or the launcher in a built checkout.

```bash
source <(local-tickets completion bash)
# Or, from the repository root
source <(./work/lt completion bash)
```

Either command enables completion for both `local-tickets` and `./work/lt`.
Try typing `./work/lt ti` and pressing Tab to complete `ticket`. Press Tab
twice after `./work/lt ticket ` to list subcommands, or press Tab after
`./work/lt ticket list --rea` to complete `--ready`. Completion covers
command names and flags. Supply IDs and option values yourself.

To keep completion enabled across sessions, save the script once. For an
embedded installation, use `./work/lt` in place of `local-tickets` below.

```bash
local-tickets completion bash > ~/.local-tickets-completion.bash
```

Add this line to `~/.bashrc` and run it in your current shell.

```bash
source ~/.local-tickets-completion.bash
```

After upgrading, regenerate the saved script and source it again to pick up
new commands and options.

## Initialize a repository

With `local-tickets` on PATH, run these commands in a fresh Git worktree.

```sh
local-tickets init
./work/lt validate
./work/lt ticket add "First task"
./work/lt ticket list --ready
./work/lt ticket next
./work/lt ticket start MAIN-0001
./work/lt ticket done MAIN-0001
./work/lt validate
```

`init` creates `.local-tickets`, the workspace guides, an executable POSIX
launcher, `tickets/.gitkeep`, and an active `projects/main.md` with prefix `MAIN`.
It prints an optional discovery line for the root `AGENTS.md` and leaves
that file untouched. Commit the configuration and workspace together,
including `.gitkeep` so clones include `tickets/` even when the backlog is empty.
The CLI creates project folders and archive directories on first use.
They need no additional placeholders.

To customize a new workspace, choose a direct child of the repository
root and supply the initial project settings.

```sh
local-tickets --root . init --directory planning --project core --title "Core development" --prefix CORE
```

Repeat the same command to restore missing files. Existing configuration,
projects and tickets are validated and preserved. Initial project options
only apply when no projects exist. Review any conflicting generated files
before approving their replacement with `--replace lt`, `--replace README.md`
or `--replace AGENTS.md`. Each approval applies only inside the workspace.

## Choose an installation

Run the examples from the repository that owns the tickets. Its generated
`./work/lt` launcher computes the root from its own location and passes
`--root` to the CLI, even when called from inside another Git checkout.
Use your configured directory in place of `work` if you changed it.
You manage Git setup, ignore rules, and updates yourself.

### Git submodule

A submodule pins the CLI revision for everyone. Git creates or updates
`.gitmodules` at the repository root. Commit it and the submodule reference
alongside your workspace. Set `LOCAL_TICKETS_URL` to the CLI repository URL.

```sh
git submodule add "$LOCAL_TICKETS_URL" tools/local-tickets
(cd tools/local-tickets && npm ci && npm run build)
node tools/local-tickets/dist/cli.js --root . init --embedded tools/local-tickets
./work/lt validate
```

After cloning the parent, run `git submodule update --init tools/local-tickets`
and repeat the build command. To upgrade, fetch and check out the desired
revision inside the submodule, rebuild, then stage and commit the updated
`tools/local-tickets` reference in the parent.

### Raw nested clone

For a personal checkout without `.gitmodules`, first add
`/tools/local-tickets/` to the parent's committed `.gitignore` or to
`.git/info/exclude` for a local-only rule. Run
`git clone "$LOCAL_TICKETS_URL" tools/local-tickets`, then use the same
build and initialization commands as for a submodule. The parent records
no revision and fresh clones lack the tool. Document the URL, commit ID,
checkout path, and build steps so others can reproduce the installation.

### Separate checkout or PATH

An external installation keeps the CLI outside the repository. Each
contributor needs a compatible build. With a separate checkout built as
described above, you can invoke it directly from the consuming repository.

```sh
node /path/to/local-tickets/dist/cli.js --root . init
node /path/to/local-tickets/dist/cli.js ticket list
```

Direct invocation uses an explicit `--root` first, then the nearest
`.local-tickets` above or in the working directory, then the current Git
worktree. Inside the tool's own checkout, use the parent's launcher or
pass the parent's path explicitly to work on its tickets.

The default launcher requires an executable named `local-tickets` on PATH.
For example, symlink the built `dist/cli.js` to `~/.local/bin/local-tickets`
if that directory is on PATH.

### Switch an existing launcher

Prepare the destination installation first. Review any local launcher edits
before replacing it. Choose one command, then run `./work/lt validate`.

```sh
# Use the executable on PATH
local-tickets --root . init --replace lt

# Use a built checkout relative to the consuming root
node tools/local-tickets/dist/cli.js --root . init --embedded tools/local-tickets --replace lt
```

The launcher path stays the same. Tickets, projects, and configuration
need no migration. Switching leaves any previous checkout in place.

## Configuration and Markdown files

The root `.local-tickets` file contains JSON. Supply `schemaVersion` and
`directory` when writing it by hand. The directory must resolve to a direct
child of the repository root. The two retention policies are optional.

```json
{
  "schemaVersion": 1,
  "directory": "work",
  "groupTicketsByProject": true,
  "retention": {
    "tickets": { "strategy": "archive" },
    "projects": { "strategy": "preserve" }
  }
}
```

### Group tickets by project

By default, `ticket add` writes `work/tickets/main/MAIN-0001.md` for project
`main`. The CLI creates the folder on the first write and names it after the
selected project ID, even with a custom ticket ID or a default project.
The same setting controls where completed and cancelled tickets are
archived by default. Project documents and their archives stay flat.

| `groupTicketsByProject` | Regular ticket | Archived ticket |
| --- | --- | --- |
| Omitted or `true` | `work/tickets/main/MAIN-0001.md` | `work/archive/tickets/main/MAIN-0001.md` |
| `false` | `work/tickets/MAIN-0001.md` | `work/archive/tickets/MAIN-0001.md` |

Both layouts can coexist in either location. Changing the setting affects
new tickets and new archive operations immediately. To reorganize existing
files, set the desired layout and run these commands from the repository root.

```sh
./work/lt clean --dry-run
./work/lt clean
./work/lt validate
```

Review the preview before applying it. **Cleanup also applies pending archives
and deletions.** To downgrade to a flat-only CLI, set `groupTicketsByProject`
to `false` and complete these steps with the newer CLI first.

The CLI reads one level of directories whose names exactly match known
project IDs, including closed and archived projects. Use real directories
with portable names. A ticket in another project's folder fails validation.
Unrecognized folders are ignored, so removing a project document by hand
can hide its tickets. Restore the document to make them visible again.

### Markdown documents

Each document begins with an HTML comment containing a marker line and a
JSON object. Use the ID as the filename stem. The CLI reads the JSON title,
so update the heading too when renaming by hand. Keep timestamps in ISO 8601
format with a timezone. Run `./work/lt validate` after manual changes.

Use `edit-title` to update the JSON title and Markdown heading together.
Specify the entity type because tickets and projects can share an ID.

```sh
./work/lt edit-title ticket MAIN-0001 "Add document autosave"
./work/lt edit-title project main "Core implementation"
```

Supply a nonblank, single-line title. The command replaces a level-one
heading (`# Title`) on the first nonblank body line. Otherwise it inserts a
heading above the existing content. The ID, file path and status stay the same.

For example, `work/projects/main.md` describes the project and how to
recognize completion.

```markdown
<!-- local-tickets-project
{
  "id": "main",
  "title": "First release",
  "status": "active",
  "identifiers": { "strategy": "sequential", "prefix": "MAIN", "padding": 4 },
  "createdAt": "2026-12-20T12:00:00Z"
}
-->

# First release

## Completion criteria

- Users can save a draft and open it again.
```

Optional project fields include `default` (boolean) and `priorityAdjustment`
(integer, default 0). At most one project may declare itself the default.
Closed projects require a `closedAt` timestamp. Each project needs an
`identifiers` object. Its defaults are sequential numbering, prefix `LT`
and four digits of padding. The creation commands set the prefix from the
project ID unless overridden. For random IDs, replace the object with
`{"strategy":"numeric","prefix":"MAIN","length":6}` or use
`alphanumeric` for Crockford base32. Both use six characters by default.
Use positive integers for padding and length. Changing generation settings
leaves existing IDs intact.

A ticket such as `work/tickets/main/MAIN-0001.md` names its project explicitly.
Every field shown is required. List blocker IDs in `blockedBy`, including
those in other projects. Keep the work description and acceptance criteria
in the Markdown body.

```markdown
<!-- local-tickets
{
  "id": "MAIN-0001",
  "title": "Save a draft",
  "project": "main",
  "status": "open",
  "priority": 2,
  "blockedBy": [],
  "createdAt": "2026-12-20T12:01:00Z"
}
-->

# Save a draft

## Acceptance criteria

- Closing and reopening the editor restores the draft.
```

## Validate and read tickets

```sh
./work/lt validate
./work/lt ticket --help
./work/lt ticket show TICKET-0003
./work/lt ticket list --ready --status open
./work/lt ticket next --project tickets --json
```

The CLI discovers the workspace from the current directory. Pass
`--root PATH` before the command to select a workspace explicitly.
`validate`, `ticket show`, `ticket list`, `ticket next`, and `ticket graph` check the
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

### View ticket dependencies

```sh
./work/lt ticket graph
./work/lt ticket graph --format terminal
./work/lt ticket graph --format ascii
./work/lt ticket graph --format mermaid
./work/lt ticket graph --format json
```

`ticket graph` includes every ticket in the validated workspace, including
terminal tickets and tickets with no dependencies. In a terminal, the
command draws a tree from blockers to dependents.

```text
3 tickets | 2 dependencies | 2 projects

◆ CORE-0001  Define persistence format
└── ○ LAB-0002  Prototype autosave
● CORE-0002  Build storage adapter
└── ↪ LAB-0002  Prototype autosave

◆ ready  ○ blocked  ● doing  ✓ done  × cancelled  ↪ already shown
```

Roots and siblings appear in ticket ID order. Each ticket expands on its
first visit. If several tickets block the same dependent, subsequent visits
show a reference (`↪`) so you can see every dependency without repeating
whole branches. The summary counts each ticket once.

Piping or redirecting stdout defaults to Mermaid. Specify `--format terminal`
to save the Unicode tree or `--format ascii` for plain connectors and
markers. Both preserve Unicode titles. Explicit formats always override
the default.

In Mermaid, each arrow points from a blocker to its dependent. For example,
the first dependency above looks like this.

```mermaid
flowchart LR
  n0["CORE-0001: Define persistence format<br/>core | READY | Priority 2 | Effective 1"]:::ready
  n1["LAB-0002: Prototype autosave<br/>lab | BLOCKED | Priority 3 | Effective 3"]:::blocked
  n0 --> n1
  classDef ready fill:#dcfce7,stroke:#15803d,stroke-width:2px,color:#17212b
  classDef blocked fill:#fef3c7,stroke:#92400e,stroke-dasharray:6 3,color:#17212b
```

Each label shows the project, state, base priority, and effective priority.
Ready, doing, and done tickets use medium, thick, and thin solid borders,
respectively. Blocked tickets have dashed borders and cancelled tickets
have dotted borders. Mermaid labels collapse whitespace in titles. JSON
preserves the original title.

## Create and update tickets

```sh
./work/lt ticket add "Add document autosave" --project core --priority 1
./work/lt ticket start CORE-0001
./work/lt ticket done CORE-0001
mv work/archive/tickets/core/CORE-0001.md work/tickets/core/
./work/lt ticket reopen CORE-0001
./work/lt ticket cancel CORE-0001
./work/lt ticket priority CORE-0002 1
./work/lt ticket block CORE-0002 --on LAB-0001
./work/lt ticket unblock CORE-0002 --from LAB-0001
```

`ticket add` creates an open ticket with an acceptance-criteria template and a
heading based on the supplied title. Use a nonblank, single-line title. Base
priority defaults to `2` and accepts non-negative safe integers. The project
allocates the ID unless you supply a workspace-unique `--id ID`. With no
`--project`, creation uses the sole non-closed project or the configured
default. When neither rule supplies a project, pass `--project ID`. The
selected project must be active.

| Command | Current status | New status |
| --- | --- | --- |
| `ticket start <id>` | `open` | `doing` |
| `ticket done <id>` | `doing` | `done` |
| `ticket cancel <id>` | `open` or `doing` | `cancelled` |
| `ticket reopen <id>` | `done` or `cancelled` | `open` |

Lifecycle commands preserve the Markdown body. Dependencies are satisfied
only while the referenced ticket is `done`. Reopening a ticket in a closed
project requires reopening the project first. To reopen an archived ticket,
first move its Markdown file back under `tickets/` or `tickets/<project-id>/`.

`ticket priority` sets the ticket's base priority using the same non-negative
safe integer range as `ticket add`. In the example, `--on LAB-0001` makes
`CORE-0002` depend on `LAB-0001`, and `--from LAB-0001` removes that
dependency from `CORE-0002`. Dependencies can cross projects. Both commands
validate the full dependency graph and report the updated ticket's readiness.
`ticket unblock` requires the dependency to exist on the specified ticket.

## Create and manage projects

```sh
./work/lt project add core --title "Core implementation" --prefix CORE
./work/lt project show core
./work/lt project list --planned
./work/lt project start core
./work/lt project close core
./work/lt project reopen core
```

`project add <id>` creates a planned project. If omitted, `--title` uses the
ID and `--prefix` uses the uppercased ID. Prefixes must be unique across the
workspace, including archived projects. The initial Markdown has a title
heading, completion criteria, and a section for a closing summary.

`project list` shows active projects by default. Use one of `--planned`,
`--active`, `--closed`, or `--all` to choose a view. List results are ordered
by project ID. `project show <id>` includes the original Markdown body and
can show an archived project.

| Command | Current status | New status |
| --- | --- | --- |
| `project start <id>` | `planned` | `active` |
| `project close <id>` | `active` | `closed` |
| `project reopen <id>` | `closed` | `active` |

Closing requires every ticket in the project to be done or cancelled, including
archived tickets. Finishing the last ticket leaves the project active until you
close it explicitly. The current default project is ineligible for closure,
including the implicit default when there is only one non-closed project.
Select another non-closed project by setting `"default": true` in its Markdown
metadata and clear any existing explicit default. If the project is the only
non-closed one, first add another project. Closing sets `closedAt` and reopening
clears it. Lifecycle commands preserve the project body and existing ticket
IDs. To reopen an archived project, first move its Markdown file to the regular
`projects/` directory.

## Retention and cleanup

By default, `ticket done` and `ticket cancel` archive the ticket, while
`project close` keeps the project in `projects/`. Set `retention.tickets`
and `retention.projects` independently in `.local-tickets`. For example,
use `"tickets": { "strategy": "preserve" }` inside `retention` to keep
completed and cancelled tickets in place.

- `preserve` keeps the document in its regular directory. The default active
  views hide terminal tickets and closed projects.
- `archive` moves the document under the workspace. Set an optional
  workspace-relative `directory` or use the defaults `archive/tickets` and
  `archive/projects`. Archives must be separate from each other and the
  regular directories. Archived documents remain visible to `show`, status
  filters, and workspace validation.
- `delete` removes a done ticket after updating the metadata of all tickets
  that depend on it. A cancelled ticket stays pending while any ticket
  depends on it. Project deletion requires a closed project with no tickets
  and requires ticket delete retention whenever tickets are present.

For example, with `retention.tickets` set to
`{"strategy":"archive","directory":"history/completed"}`, a grouped ticket
for project `core` named `draft.md` moves to
`work/history/completed/core/draft.md`. The CLI creates archive directories
on demand and preserves custom filenames. Keep ticket archive retention
enabled while reading or migrating that archive.

Use `validate` to see pending retention, including after manual status edits.
`validate` accepts mixed layouts. Use `clean --dry-run` to preview pending
retention and file moves together. It checks for conflicts without creating
directories. Two projects can each archive `draft.md` in grouped folders.
Flattening that archive would cause a collision. Rename one file and preview
again.

`clean` applies retention first, then reorganizes regular and archived tickets
within their respective directories in ticket ID order. This includes
preserved history and tickets whose deletion is blocked. The CLI reports blockers by ID. Layout
moves preserve filenames, contents and permissions. Empty folders remain.
The CLI does not update links to moved files. Repeat cleanup to check that
there is no work left.

Run workspace writes and manual edits one at a time. An operational failure
exits with status 1. Earlier actions may have succeeded. Resolve the reported
failure and rerun `clean`. Ticket moves use hard links on the same filesystem.
If interrupted between linking the new path and removing the old one, inspect
both paths in the duplicate ID error. Confirm the documents are identical
before removing the extra link, then validate and retry.

## JSON output and exit status

`--json` (or `--format json` for `ticket graph`) writes one newline-terminated
JSON value to stdout.

| Command | JSON value |
| --- | --- |
| `validate` | Object with `valid: true`, integer counts `projects` and `tickets`, and a `pendingRetention` array. Entries contain `entity`, `id`, and `strategy`, with a `blockedBy` array of ticket IDs when applicable. |
| `ticket list` | Array of ticket summaries in priority order. An empty list is `[]`. |
| `ticket graph --format json` | Object with a `nodes` array of ticket summaries sorted by ID and an `edges` array of objects such as `{"from":"CORE-0001","to":"LAB-0002"}`. Each edge names the blocker in `from` and the dependent in `to`. Edges sort lexicographically by `from`, then `to`. An empty graph is `{"nodes":[],"edges":[]}`. |
| `ticket next` | One ticket summary, or `null` when no ticket qualifies. |
| `ticket show` | One ticket summary with a `body` string containing the exact Markdown after the metadata comment. |
| `ticket add`, `ticket start`, `ticket done`, `ticket cancel`, `ticket reopen`, `ticket priority`, `ticket block`, `ticket unblock` | One ticket summary for the committed change. |
| `project list` | Array of project summaries ordered by ID. An empty list is `[]`. |
| `project show` | One project summary with a `body` string containing the exact Markdown after the metadata comment. |
| `project add`, `project start`, `project close`, `project reopen` | One project summary for the committed change. |

A ticket summary contains the strings `id`, `title`, `project`, `status`, and
`createdAt`, plus the numeric fields `priority` (base priority),
`priorityAdjustment` (project adjustment), and `effectivePriority` (their
sum). The arrays `blockedBy` and `blocks` contain dependency and dependent IDs
in lexicographic order. The `readiness` object includes a `state` of
`ready`, `blocked`, `doing`, `done`, or `cancelled`. When `state` is
`blocked`, it also includes an `unsatisfiedDependencies` array of IDs in
lexicographic order.

A project summary contains `id`, `title`, `status`, `createdAt`,
`priorityAdjustment`, and its `identifiers` settings. `default` is true for
the workspace's effective default, including an implicit default. `archived`
indicates whether the file is in the project archive. `closedAt` is included
when present in the metadata.

Successful commands exit with status `0`, including an empty list. A
`ticket next` with no ready candidate exits with status `2` and writes
`null` in JSON mode or `No ready tickets.` in human mode. Usage errors,
invalid workspaces, and unknown ticket or project IDs exit with status `1`
and write a diagnostic to stderr.

## Packaging and upgrades

From a checkout with development dependencies installed, run `npm pack`.
The prepack step builds a fresh `dist/` with JavaScript, source maps and
initialization and completion templates. Install the archive with npm as shown
above. The installed CLI needs only Node.js. The generated launcher uses a
POSIX shell. The package declares `SUL-1.0` and includes the canonical
[license](LICENSE.md).

Versions follow Semantic Versioning. During 0.x development, minor releases
may break compatibility and patches preserve it. Starting with 1.0, breaking
changes to commands, JSON output or workspace formats require a major release,
backward-compatible features a minor release and fixes a patch release.

Before upgrading, commit the workspace and configuration and review the
target release for migrations. Install the new archive over the old version
or update and rebuild the embedded checkout. Check `./work/lt version` and
`./work/lt validate`. Review generated file conflicts before rerunning
`init` with any replacement flags. Version 0.1.0 reads schema version 1.

**Existing workspaces and scripts** should preview `clean --dry-run` before
the first cleanup after upgrading. If `retention.tickets` is omitted,
`clean` archives existing done and cancelled tickets. Set the ticket
strategy to `preserve` before upgrading to keep the previous default.
Explicit policies remain unchanged. With `groupTicketsByProject` omitted,
`clean` groups flat tickets by project. Check documentation links and
scripts that reference ticket paths.
Older CLI versions may read grouped regular tickets but miss grouped
archives. Upgrade all installations before enabling grouped archives or
set `groupTicketsByProject` to `false` to keep both locations flat.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Type-check source and tests without emitting JavaScript. |
| `npm run build` | Emit the CLI, initialization and completion templates, and source maps into `dist/`. |
| `npm run lint` | Lint source, tests, configuration, and scripts. |
| `npm run lint:fix` | Apply available ESLint fixes. |
| `npm test` | Run Jest, including a smoke test of the compiled CLI. |
| `npm run test:watch` | Run Jest in watch mode. |
| `npm run coverage` | Print coverage and write reports to `coverage/`. |
| `npm run test:package` | Build, inspect and install a temporary tarball offline, then exercise the installed CLI. |
| `npm run ci` | Type-check, lint, run all tests including package verification, and validate the repository backlog. |

Verification requires Git, tar, a POSIX shell and Bash for completion tests. See the [RFC acceptance checklist](https://github.com/Ross-Alexandra/local-tickets/blob/main/ACCEPTANCE.md).
The test scripts configure Node's VM modules for Jest automatically. Tests
can run before the build.
