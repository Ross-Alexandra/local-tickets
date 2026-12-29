import { basename, join, relative } from 'node:path';
import { resolveArchiveDirectory, RetentionStrategy, type ProjectContext } from '../config/index.ts';
import { archiveDocument, assertArchiveDestinationAvailable, commitDocument, deleteDocument } from '../documents/index.ts';
import { archiveTicket, buildTicketGraph, prepareTicketUpdate, type Ticket, type TicketGraph } from '../tickets/index.ts';
import type { PendingRetention } from './retention.ts';
import type { Workspace } from './store.ts';

/**
 * Apply an unblocked action selected from the validated workspace, or preview it without writing.
 * Returns the graph needed to evaluate blockers for the next action.
 * @throws If the action is blocked or cannot be prepared or applied.
 */
export function runRetentionAction(
  context: ProjectContext, workspace: Workspace, action: PendingRetention, dryRun: boolean,
): TicketGraph {
  const { entity, id, strategy } = action;
  try {
    if (action.blockedBy) throw new Error('Resolve the outstanding ticket references first.');

    if (entity === 'ticket') {
      const ticket = workspace.graph.byId.get(id);
      if (!ticket) throw new Error('The ticket is no longer in the workspace.');
      if (strategy === RetentionStrategy.delete) return deleteTicket(context.directory, workspace, ticket, dryRun);

      archiveTicket(context, ticket, dryRun);
    } else {
      const project = workspace.catalog.byId.get(id);
      if (!project) throw new Error('The project is no longer in the workspace.');

      if (strategy === RetentionStrategy.archive) {
        archiveProject(context, project.sourcePath, dryRun);
      } else if (!dryRun) {
        // Pending analysis already checked that the closed project owns no tickets.
        deleteDocument(context.directory, project.sourcePath);
      }
    }

    return workspace.graph;
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`Could not ${strategy} ${entity} ${JSON.stringify(id)}. ${detail}`, { cause });
  }
}

function archiveProject(context: ProjectContext, sourcePath: string, dryRun: boolean): void {
  const policy = context.retention.projects;
  if (policy.strategy !== RetentionStrategy.archive) throw new Error('Expected an archive policy.');

  const archiveDirectory = resolveArchiveDirectory(context.directory, relative(context.directory, policy.directory), [
    context.ticketsDirectory, context.projectsDirectory,
  ]);

  if (dryRun) assertArchiveDestinationAvailable(join(archiveDirectory, basename(sourcePath)));
  else archiveDocument(context.directory, sourcePath, archiveDirectory);
}

function deleteTicket(
  workspaceDirectory: string, { catalog, graph }: Workspace, { id, sourcePath }: { id: string; sourcePath: string },
  dryRun: boolean,
): TicketGraph {
  const updates: ReturnType<typeof prepareTicketUpdate>[] = [];
  const replacements = new Map<string, Ticket>();
  for (const dependentId of graph.blocks.get(id) ?? []) {
    const dependent = graph.byId.get(dependentId);
    if (!dependent) throw new Error(`Missing dependent ticket ${JSON.stringify(dependentId)}.`);

    const blockedBy = dependent.blockedBy.filter(dependency => dependency !== id);
    if (dryRun) {
      replacements.set(dependentId, { ...dependent, blockedBy });
      continue;
    }

    const update = prepareTicketUpdate(workspaceDirectory, dependent, current => {
      if (current.status !== dependent.status || current.project !== dependent.project
        || current.blockedBy.length !== dependent.blockedBy.length
        || current.blockedBy.some((dependency, index) => dependency !== dependent.blockedBy[index])) {
        throw new Error(`Dependent ${JSON.stringify(current.sourcePath)} changed during retention. Retry cleanup.`);
      }

      return { blockedBy };
    });
    updates.push(update);
    replacements.set(dependentId, update.ticket);
  }

  const remaining = [...graph.byId.values()]
    .filter(ticket => ticket.id !== id)
    .map(ticket => replacements.get(ticket.id) ?? ticket);

  const proposed = buildTicketGraph(remaining, catalog);
  if (!dryRun) {
    for (const { destination, document, replacementMode } of updates) {
      commitDocument(destination, document, { replacementMode });
    }
    deleteDocument(workspaceDirectory, sourcePath);
  }

  return proposed;
}
