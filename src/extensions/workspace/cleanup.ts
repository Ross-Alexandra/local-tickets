import { basename, join } from 'node:path';
import { RetentionStrategy, type ProjectContext } from '../config/index.ts';
import { applyTicketMove, planTicketMoves, TicketStatus, type TicketMove } from '../tickets/index.ts';
import { listPendingRetention, type PendingRetention } from './retention.ts';
import { runRetentionAction } from './retention-actions.ts';
import { loadWorkspaceFromContext, type Workspace } from './store.ts';

/** Completed or simulated retention, remaining blockers and ticket moves in execution order. */
export interface CleanupResult {
  readonly actions: readonly PendingRetention[];
  readonly pending: readonly PendingRetention[];
  readonly moves: readonly TicketMove[];
}

/**
 * Preview all retention and layout changes before applying either.
 * @throws On conflicts or filesystem errors. Earlier operations may already have succeeded.
 */
export function cleanWorkspace(context: ProjectContext, dryRun: boolean): CleanupResult {
  const initial = loadWorkspaceFromContext(context);
  const preview = planCleanup(context, initial);
  if (dryRun) return preview;

  let workspace = initial;
  const completed: string[] = [];
  try {
    for (const action of preview.actions) {
      const current = nextAction(listPendingRetention(context, workspace), workspace);
      if (current?.entity !== action.entity || current.id !== action.id) throw new Error('Retention changed. Retry cleanup.');

      runRetentionAction(context, workspace, current, false);
      completed.push(`${action.strategy} ${action.entity} ${JSON.stringify(action.id)}`);
      workspace = loadWorkspaceFromContext(context);
    }

    // Retention can rewrite dependent documents and release occupied paths.
    const moves = planTicketMoves(context, workspace.graph.byId.values());
    for (const move of moves) {
      applyTicketMove(context, move);
      completed.push(`move ticket ${JSON.stringify(move.id)}`);
    }
    if (moves.length > 0) workspace = loadWorkspaceFromContext(context);

    return { actions: preview.actions, pending: listPendingRetention(context, workspace), moves };
  } catch (cause) {
    if (completed.length === 0) throw cause;

    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`${detail} Already completed: ${completed.join(', ')}.`, { cause });
  }
}

function planCleanup(context: ProjectContext, initial: Workspace): CleanupResult {
  let workspace = initial;
  const actions: PendingRetention[] = [];
  const previewed = { ticket: new Set<string>(), project: new Set<string>() };
  const departing = new Set<string>();
  const archives = new Map<string, string>();
  while (true) {
    const pending = listPendingRetention(context, workspace).filter(item => !previewed[item.entity].has(item.id));
    const action = nextAction(pending, workspace);
    if (!action) {
      const moves = planTicketMoves(context, workspace.graph.byId.values(), departing);
      return { actions, pending, moves };
    }

    const graph = runRetentionAction(context, workspace, action, true);
    if (action.entity === 'ticket') {
      const ticket = workspace.graph.byId.get(action.id);
      if (!ticket) throw new Error(`Missing ticket ${JSON.stringify(action.id)}.`);

      departing.add(ticket.sourcePath);
      const policy = context.retention.tickets;
      if (policy.strategy === RetentionStrategy.archive) {
        // Two nested documents can share a filename but the ticket archive is flat.
        const target = join(policy.directory, basename(ticket.sourcePath));
        const previous = archives.get(target);
        if (previous) {
          throw new Error(`Tickets ${JSON.stringify(previous)} and ${JSON.stringify(ticket.id)} both archive to ${JSON.stringify(target)}.`);
        }
        archives.set(target, ticket.id);
      }
    }

    actions.push(action);
    previewed[action.entity].add(action.id);
    workspace = { ...workspace, graph };
  }
}

function nextAction(pending: readonly PendingRetention[], workspace: Workspace): PendingRetention | undefined {
  const actionable = pending.filter(item => item.blockedBy === undefined);
  return actionable.find(item => item.entity === 'ticket'
    && workspace.graph.byId.get(item.id)?.status === TicketStatus.done
    && item.strategy === RetentionStrategy.delete) ?? actionable[0];
}
