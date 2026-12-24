<!-- local-tickets
{
  "id": "PROJECT-0003",
  "title": "Implement project lifecycle commands",
  "project": "projects",
  "status": "done",
  "priority": 1,
  "blockedBy": [
    "PROJECT-0002",
    "TICKET-0005"
  ],
  "createdAt": "2026-12-21T20:00:03Z"
}
-->

# Implement project lifecycle commands

Implement creation, inspection, activation, explicit closure, and reopening for
project Markdown resources.

## Scope

- Implement `project add`, `show`, `list`, `start`, `close`, and `reopen`.
- Write the project title to metadata and use it for the initial Markdown
  heading when creating a project.
- Support planned, active, and closed list filters and stable JSON output.
- Require all project tickets to be done or cancelled before closure.
- Refuse closure while the project is default unless another default is selected.
- Record `closedAt` and preserve space for a human closing summary.
- Reopen closed projects to active without changing existing ticket IDs.

## Acceptance criteria

- Project lifecycle transitions enforce the RFC state machine.
- `project add` creates a project with a nonblank metadata title and a matching
  initial heading.
- Completing the final ticket does not close its project automatically.
- Project closure validates terminal tickets and default selection before write.
- Reopening makes the project eligible for new tickets and default selection.
- Project Markdown bodies survive metadata mutations unchanged.
- End-to-end tests cover every command, transition, and refusal case.

## Implementation plan

### 1. Share document mechanics with the existing ticket path

| Duplication to remove or avoid | Planned change |
| --- | --- |
| Ticket add validates a single-line title and escapes it for a Markdown heading. Project add needs both. | Move title normalization and heading rendering into `extensions/documents`. Use them for both add commands and keep the acceptance-criteria and closing-summary templates with their respective types. Keep document readers compatible with existing metadata titles. |
| Ticket ID allocation defines portable filename rules that project creation also needs. | Move the portable Markdown filename check and its constants into `extensions/documents`. Keep ticket ID generation and project prefix selection with their respective types. Validate filenames on creation and use the stored source path on updates. |
| Ticket mutations resolve the destination beneath the workspace, check that the existing file is regular, reread it, retain its permission bits, and wrap write failures with the path. Projects need the same sequence. | Extract those steps into `extensions/documents` around the existing `writeDocumentFile`. Have the shared read step return the fresh source and replacement mode. Leave validation of the proposed state between preparation and commit in the caller. Reuse atomic no-overwrite creation and atomic replacement. Preserve ticket diagnostics with a caller-supplied resource label. |
| Both parsers wrap metadata errors with resource and path context and validate common string and timestamp fields. Both write paths need raw metadata and the exact body. | Share the contextual parse and common field checks in `extensions/documents`. Let each parser validate its own schema and expose a raw-metadata result for its write path. Use the existing metadata serializer. Keep the ticket serializer's canonical field order and extra-field handling. Apply project lifecycle changes to the raw project metadata so omitted defaults, identifier settings, and unknown fields survive. |
| Both stores walk the regular directory and then an optional archive. | Reuse `readMarkdownDocuments`. Share the directory traversal as a small iterator if both stores can consume it directly. Preserve filename order, the optional missing archive, and the project's early duplicate-ID diagnostics. |
| Project show and lifecycle commands will repeat the single-ID and JSON parsing already present in ticket show and lifecycle commands. Project mutations will repeat context loading and error output in the ticket mutation runner. | Extract the common argument validation and mutation runner under `commands/`. Keep usage, summaries, and confirmations with the command groups. Reuse `defineCommandGroup` and `withWorkspace` for dispatch and reads. |
| Both show commands need to print a human-readable summary followed by the Markdown body, and both groups emit newline-terminated JSON. | Share output mechanics under `commands/`. Keep field selection, summaries, and ticket dependency lines with the resource that defines them. |

Migrate the ticket callers as each helper is introduced. Keep ticket response
shapes, write behavior, and validation order covered by the existing tests.

### 2. Implement project creation and lifecycle

- Keep project metadata defaults, serialization, and transition rules in
  `extensions/projects`. Put operations that need both the project catalog and
  the ticket graph in `extensions/workspace`. Ticket code already imports
  projects, so workspace orchestration can use both without adding an import
  cycle. Reuse the existing workspace load sequence for reads and mutations.
- Create planned projects in the regular project directory. Use the supplied
  title or fall back to the ID, use the existing sequential defaults, and
  derive the prefix from the uppercased ID unless `--prefix` is supplied.
  Validate the ID and prefix for use in filenames and validate uniqueness
  across regular and archived projects. Generate the title heading, completion
  criteria, and a blank closing summary section at creation time.
- Enforce `planned → active` for start, `active → closed` for close, and
  `closed → active` for reopen. Resolve the project by ID, reread its stored file,
  and verify the ID and source state before proposing a change. Set `closedAt`
  on close and remove it on reopen. Preserve the exact Markdown body, including
  any closing summary, and retain the original filename and permissions.
- Use the catalog's effective default when checking closure, including the
  implicit default when only one non-closed project exists. To close that sole
  project, first add another project and select it through project metadata.
  To switch an explicit default, clear the old flag and set the new one in
  project metadata. Use the existing catalog rules for both cases.
- Build the proposed catalog and validate the full ticket graph against it
  before committing. Reuse the graph's existing rule that a closed project
  can own only done or cancelled tickets. That includes tickets from the
  configured archive and keeps cross-project dependencies valid. Closing
  changes only the project document, so ticket completion remains independent
  and reopening keeps ticket IDs and dependencies intact.
- Keep archived projects available to show and list. If asked to reopen an
  archived record, direct the user to move it back to the regular project
  directory first. The catalog requires archived projects to be closed.
  Automated archive moves and retention belong to [PROJECT-0004](PROJECT-0004.md).

### 3. Register and document the commands

- Add the static `project` group for `add <id> [--title <title>] [--prefix <prefix>]`,
  `show <id>`, `list`, `start <id>`, `close <id>`, and `reopen <id>`.
  Keep per-command help and validate arguments before workspace discovery.
- Make list default to active projects. Support mutually exclusive
  `--planned`, `--active`, `--closed`, and `--all`, with results sorted
  lexicographically by ID across the regular directory and archive.
- Support `--json` on all six commands. Emit a newline-terminated array for
  list and one object for show and successful mutations. Build the objects
  from explicit project fields, including an `archived` boolean and
  `closedAt` when present. Include the exact body in show. Document the CLI
  syntax, filter behavior, output fields, and default-project closure rule in
  the README.

### 4. Verify through the CLI

- Exercise all six commands, nested help outside a workspace, list filters and
  ordering, empty results, and JSON output. Cover duplicate IDs and prefixes
  across archive and regular files, unsafe filenames, and an occupied
  destination.
- Test all allowed and refused transition sources, unknown IDs, explicit and
  implicit default refusal, and closure after selecting another default. Cover
  open and doing tickets, done and cancelled tickets, archived ticket history,
  and a project with no tickets.
- Complete the final ticket via the CLI and verify its project stays active.
  Close and reopen the project, then prove it can be selected as the default
  and accept a new ticket. Check that existing ticket IDs and dependencies,
  the exact project body, custom metadata, and mode survive. Check that
  refused writes leave fixture files intact.
- Run `npm run ci`, then use the emitted CLI to exercise project commands in a
  fixture and run `node dist/cli.js validate` against the dogfooded backlog.
