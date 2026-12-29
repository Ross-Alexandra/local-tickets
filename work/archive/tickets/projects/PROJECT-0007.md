<!-- local-tickets
{
  "id": "PROJECT-0007",
  "title": "Reconcile ticket locations with groupTicketsByProject during clean",
  "project": "projects",
  "status": "done",
  "priority": 2,
  "blockedBy": [],
  "createdAt": "2026-12-29T23:10:16.167Z"
}
-->

# Reconcile ticket locations with groupTicketsByProject during clean

Make `clean` bring existing tickets into the layout selected by
`groupTicketsByProject`. Use the same setting for creation and cleanup.
Users can preview the complete change with the existing `clean --dry-run`
and apply it with `clean`. No new flag or prompt is needed.

| Setting | Current file | Destination |
| --- | --- | --- |
| Omitted or true | `tickets/draft.md` | `tickets/core/draft.md` |
| False | `tickets/core/draft.md` | `tickets/draft.md` |

Both examples assume the ticket declares project `core`. Preserve its actual
filename even if its ID is `CORE-0001`. A second cleanup does nothing.
Changing configuration alone, running `init`, validating or editing a ticket
must never trigger a workspace migration.

## Why use plain clean?

`clean` already applies the workspace's configured retention policies.
Applying the configured layout in the same command gives users one preview
and one operation. A separate switch would be useful if keeping a mixed
layout indefinitely while applying retention were a supported preference.
This proposal treats mixed layouts as valid between cleanups.

**Upgrade impact.** An existing workspace that omits the setting will group
flat files on its next cleanup, even with both retention policies set to
`preserve`. That includes scripts that already call `clean`. Document this
in the upgrade instructions and help. Recommend previewing first, checking
links, and setting the field to false to keep a flat workspace. Preview
includes any pending archives and deletions as well as moves.

At planning time this checkout has 25 flat tickets and five direct links
to them in `ACCEPTANCE.md` and `ARCHITECTURE.md`. Exercise migration on a
disposable copy. Leave the real backlog and link updates for a separate,
deliberate repository migration. The CLI must not rewrite Markdown links.

## Implementation plan

Paths below are relative to `src/extensions/` unless indicated otherwise.

### 1. Plan moves from the validated workspace

Add `tickets/layout.ts` and expose its public operations via
`tickets/index.ts`. Keep layout rules beside `tickets/paths.ts`. Rename
`newTicketPath` to `ticketPathForLayout` and share it with `createTicket`.
On migration, pass the original basename directly. Do not allocate an ID,
derive a new filename from metadata or reserialize the document.

```ts
/** One regular ticket whose parent directory needs to change. */
export interface TicketMove {
  readonly id: string;
  readonly project: string;
  readonly sourcePath: string;
  readonly destination: string;
}

/** Compute moves in ticket ID order without writing to disk. */
export function planTicketMoves(
  context: ProjectContext,
  tickets: Iterable<Ticket>,
): readonly TicketMove[] {
  const moves: TicketMove[] = [];
  for (const { id, project, sourcePath, archived } of tickets) {
    if (archived) continue;

    const destination = ticketPathForLayout(context, project, basename(sourcePath));
    if (destination !== sourcePath) moves.push({ id, project, sourcePath, destination });
  }

  return moves.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
```

Use the graph's full `byId` collection. Include preserved terminal tickets,
tickets owned by closed or archived projects, and tickets whose deletion
remains blocked. Leave project files, archives, placeholders, unrelated
subdirectories and empty project directories alone. Keep the catalog-based
discovery boundary from PROJECT-0006.

### 2. Preview retention first and preflight the entire plan

Move the public `cleanWorkspace` orchestration into `workspace/cleanup.ts`.
Keep `listPendingRetention` and the single-entity `retainEntity` path in
`workspace/retention.ts`. Extract the current cleanup loop as a reusable
retention pass. Preserve done-ticket deletion priority, graph updates and
repeated blocker evaluation. Expose the final workspace to the coordinator.

```ts
/** Completed or previewed cleanup actions and remaining retention blockers. */
export interface CleanupResult {
  readonly actions: readonly PendingRetention[];
  readonly pending: readonly PendingRetention[];
  readonly moves: readonly TicketMove[];
}
```

1. Load the validated workspace and run the retention pass in preview mode
   for both commands. In `workspace/retention-actions.ts`, simulated deletion
   drops a ticket from the graph but simulated archival returns the graph
   unchanged. Exclude IDs of ticket archive actions explicitly before
   planning moves. A project archive must not exclude its preserved tickets.
2. Preflight all moves before any retention or layout writes. Index planned
   destinations to catch two projects flattening different tickets named
   `draft.md`. Reject occupied targets, including dangling symlinks and
   directories. Account for paths that successful retention will vacate.
   An existing tracked ticket with no planned departure is a conflict.
   Detect case aliases on case-insensitive filesystems. Report the affected
   ticket IDs and paths and exit 1 without changing the workspace.
3. Split the read-only checks out of `ensureProjectTicketDirectory` so the
   preview can validate existing parents and portable project names without
   calling `mkdirSync`. Check regular sources, direct-child containment and
   symlinks. A missing destination project folder is expected. Reject a
   file occupying that folder. Only create folders during application.
4. For `--dry-run`, return the preview immediately. For real cleanup, run
   the existing retention pass against the real workspace, reload and
   recompute moves from surviving documents. Recheck the plan before moving.
   This preserves dependency rewrites made during deletion. Never apply a
   stale preview to a changed workspace.

### 3. Move files safely and make failures recoverable

Apply moves in the same order as the preview. Recheck source identity,
owner, parent safety and destination availability immediately before each
move. Reuse the ticket directory creation guard. Keep the no-overwrite
filesystem operation in `documents/` and export it via `documents/index.ts`.

Use the existing atomic writer's exclusive hard-link pattern for regular
files on the same filesystem. Link the source at the destination, then
unlink the source. This preserves bytes, permissions and timestamps and
fails if another file won the destination. Avoid an unchecked replacing
rename. On link failure, leave the source intact. On source unlink failure,
remove the new link only after verifying it still refers to the same file.
If rollback fails, report both paths and explain how to resolve the duplicate
before retrying. Document the same recovery for interruption between link
and unlink. Never remove unrelated files or silently overwrite a target.

Reload and validate after application. As with existing retention, an I/O
failure can leave earlier actions committed. Include completed work and the
failing paths in the error because `runWorkspaceMutation` only calls its
success reporter after the whole operation returns. Normal retries should
skip files already in the correct location.

### 4. Report the result and document the workflow

- Update `src/commands/clean/index.ts` and `arguments.ts` help to mention
  both retention and layout. Keep the existing flags. Print retention
  actions first, then moves, then unresolved blockers. Use quoted paths
  relative to the workspace and include the ID. For example,
  `Would move ticket "CORE-0001" from "tickets/draft.md" to "tickets/core/draft.md".`
  Use `Moved` on success. Print `No pending cleanup.` only when all three
  collections are empty.
- Keep `validate` read-only. Mixed layouts still validate successfully.
  Leave its output and JSON contract unchanged. Use `clean --dry-run` for
  the exact post-retention move list so validation need not simulate writes.
- Update README configuration, cleanup and upgrade sections, RFC layout
  and retention sections, and existing help and output expectations.
  Explain how to flatten with false and preview before downgrading.

## Acceptance criteria

- [x] In a custom workspace, switch from flat to grouped and back. Verify
      implicit true, explicit true and false, custom filenames, multiple
      projects, preserved history, mixed layouts and idempotent reruns.
- [x] Preview lists the same ordered actions as execution. Assert unchanged
      bytes, modes, mtimes and directory entries after preview, including
      when the destination folder does not exist.
- [x] Layout-only moves preserve document bytes, permissions, IDs, status,
      readiness and cross-project dependencies. Later edits use the new path.
      No other command moves tickets to reconcile layout.
- [x] Test archives, deletions that rewrite dependencies, blocked retention,
      a destination freed by retention and a preserved ticket whose project
      is archived. No ticket is both moved and archived or deleted.
- [x] Test conflicting basenames, occupied paths, unsafe project names,
      linked parents and a competing writer. A predictable layout conflict
      prevents even an unrelated pending deletion. Test partial failure,
      rollback diagnostics and retry with filesystem mocks.
- [x] Update `src/cli.test.ts` retention fixtures that assume flat paths after
      cleanup. Cover both layouts through the built CLI in temporary copies.
      Run `npm run ci` and `./work/lt validate` without cleaning this checkout.
