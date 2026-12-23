import { compareTimestamps } from '../document-metadata/index.ts';
import { ProjectStatus, type ProjectCatalog } from '../projects/index.ts';
import { TicketStatus, type ProjectTicket, type Ticket } from './types.ts';

/**
 * Resolve ticket ownership and calculate effective priorities for the entire input.
 * All tickets and dependency IDs are retained for workspace-wide graph validation.
 * @throws If a ticket references an unknown project or is nonterminal in a closed project.
 */
export function resolveTicketProjects(tickets: readonly Ticket[], catalog: ProjectCatalog): readonly ProjectTicket[] {
  return tickets.map(ticket => {
    const project = catalog.byId.get(ticket.project);
    if (!project) {
      throw new Error(
        `Ticket ${JSON.stringify(ticket.id)} at ${JSON.stringify(ticket.sourcePath)} references unknown project ${JSON.stringify(ticket.project)}.`,
      );
    }
    const isNonterminal = ticket.status === TicketStatus.open || ticket.status === TicketStatus.doing;
    if (project.status === ProjectStatus.closed && isNonterminal) {
      throw new Error(
        `Ticket ${JSON.stringify(ticket.id)} at ${JSON.stringify(ticket.sourcePath)} is ${ticket.status} in closed project ${JSON.stringify(project.id)} at ${JSON.stringify(project.sourcePath)}. Reopen the project or make the ticket terminal.`,
      );
    }

    return {
      ...ticket,
      projectStatus: project.status,
      priorityAdjustment: project.priorityAdjustment,
      effectivePriority: ticket.priority + project.priorityAdjustment,
    };
  });
}

/** Keep tickets from active projects for unfiltered work views. Apply after workspace graph validation. */
export function filterActiveProjectTickets<T extends ProjectTicket>(tickets: readonly T[]): readonly T[] {
  return tickets.filter(ticket => ticket.projectStatus === ProjectStatus.active);
}

/** Order selection candidates by effective priority, oldest creation instant, then lexicographic ID. */
export function compareTicketPriority(first: ProjectTicket, second: ProjectTicket): number {
  if (first.effectivePriority !== second.effectivePriority) {
    return first.effectivePriority < second.effectivePriority ? -1 : 1;
  }

  const creationOrder = compareTimestamps(first.createdAt, second.createdAt);
  if (creationOrder !== 0) return creationOrder;
  if (first.id === second.id) return 0;

  return first.id < second.id ? -1 : 1;
}
