import { RetentionStrategy, type ProjectContext } from '../config/index.ts';
import type { ProjectMutation, ProjectTransition } from '../projects/index.ts';
import { TicketStatus, transitionTicket, type TicketMutation } from '../tickets/index.ts';
import { transitionProject } from './project-mutations.ts';
import { retainEntity, type PendingRetention } from './retention.ts';

/**
 * Commit a ticket transition and apply retention if it becomes terminal.
 * @throws If the transition or retention fails. The transition may already be committed.
 */
export function transitionWorkspaceTicket(
  context: ProjectContext,
  id: string,
  status: TicketStatus,
): TicketMutation & { retention?: PendingRetention } {
  const mutation = transitionTicket(context, id, status);
  if (status !== TicketStatus.done && status !== TicketStatus.cancelled) return mutation;

  const retention = retainEntity(context, 'ticket', id);
  return retention ? { ...mutation, retention } : mutation;
}

/**
 * Commit a project transition and apply retention on close.
 * @throws If the transition or retention fails. The transition may already be committed.
 */
export function transitionWorkspaceProject(
  context: ProjectContext,
  id: string,
  transition: ProjectTransition,
): ProjectMutation & { retention?: PendingRetention } {
  const mutation = transitionProject(context, id, transition);
  if (transition !== 'close') return mutation;

  const retention = retainEntity(context, 'project', id);
  if (!retention) return mutation;

  return {
    ...mutation,
    project: { ...mutation.project, archived: retention.strategy === RetentionStrategy.archive },
    retention,
  };
}
