import type { ProjectTicket, TicketGraph } from '../../extensions/tickets/index.ts';

/** Build the public summary for a ticket in the validated graph. */
export function ticketSummary(ticket: ProjectTicket, graph: TicketGraph) {
  const { id, title, project, status, priority, priorityAdjustment, effectivePriority, createdAt } = ticket;
  const readiness = graph.readiness.get(id);
  if (readiness === undefined) throw new Error(`Missing readiness for ticket ${JSON.stringify(id)}.`);

  return {
    id,
    title,
    project,
    status,
    priority,
    priorityAdjustment,
    effectivePriority,
    createdAt,
    readiness,
    blockedBy: graph.blockedBy.get(id) ?? [],
    blocks: graph.blocks.get(id) ?? [],
  };
}

/** Format a single-line description of a ticket and the priorities used for selection. */
export function formatTicketSummary(ticket: ReturnType<typeof ticketSummary>): string {
  const { id, title, project, readiness, priority, priorityAdjustment, effectivePriority } = ticket;
  const adjustment = priorityAdjustment > 0 ? `+${priorityAdjustment}` : String(priorityAdjustment);
  const singleLineTitle = title.replace(/\s+/gu, ' ').trim();

  return `${id}  ${singleLineTitle}  (${project}, ${readiness.state}, priority ${priority}, adjustment ${adjustment}, effective ${effectivePriority})\n`;
}
