import { RetentionStrategy, type ProjectContext } from '../config/index.ts';
import { ProjectStatus } from '../projects/index.ts';
import { TicketStatus } from '../tickets/index.ts';
import { runRetentionAction } from './retention-actions.ts';
import { loadWorkspaceFromContext, type Workspace } from './store.ts';

/** A configured action that still needs to be performed, with sorted blocker IDs if blocked. */
export interface PendingRetention {
  readonly entity: 'ticket' | 'project';
  readonly id: string;
  readonly strategy: typeof RetentionStrategy.archive | typeof RetentionStrategy.delete;
  readonly blockedBy?: readonly string[];
}

/** Find pending retention in entity and ID order without changing the workspace. */
export function listPendingRetention(context: ProjectContext, workspace: Workspace): readonly PendingRetention[] {
  const pending: PendingRetention[] = [];
  const { tickets, projects } = context.retention;

  if (tickets.strategy !== RetentionStrategy.preserve) {
    for (const id of [...workspace.graph.byId.keys()].sort()) {
      const ticket = workspace.graph.byId.get(id);
      if (!ticket || ticket.archived || (ticket.status !== TicketStatus.done && ticket.status !== TicketStatus.cancelled)) continue;

      const blockedBy = tickets.strategy === RetentionStrategy.delete && ticket.status === TicketStatus.cancelled
        ? workspace.graph.blocks.get(id) ?? []
        : [];
      pending.push({ entity: 'ticket', id, strategy: tickets.strategy, ...(blockedBy.length ? { blockedBy } : {}) });
    }
  }

  if (projects.strategy !== RetentionStrategy.preserve) {
    for (const id of [...workspace.catalog.byId.keys()].sort()) {
      const project = workspace.catalog.byId.get(id);
      if (!project || project.archived || project.status !== ProjectStatus.closed) continue;

      const blockedBy = projects.strategy === RetentionStrategy.delete
        ? [...workspace.graph.byId.values()].filter(ticket => ticket.project === id).map(ticket => ticket.id).sort()
        : [];
      pending.push({ entity: 'project', id, strategy: projects.strategy, ...(blockedBy.length ? { blockedBy } : {}) });
    }
  }

  return pending;
}

/** Apply retention to a newly terminal entity, or return its blockers if deletion is pending. */
export function retainEntity(
  context: ProjectContext, entity: PendingRetention['entity'], id: string,
): PendingRetention | undefined {
  const policy = entity === 'ticket' ? context.retention.tickets : context.retention.projects;
  if (policy.strategy === RetentionStrategy.preserve) return undefined;

  const workspace = loadWorkspaceFromContext(context);
  const action = listPendingRetention(context, workspace).find(item => item.entity === entity && item.id === id);
  if (action && !action.blockedBy) runRetentionAction(context, workspace, action, false);

  return action;
}
