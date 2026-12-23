import { buildDirectedGraph, GraphError, type GraphIssue } from '../graph/index.ts';
import type { ProjectCatalog } from '../projects/index.ts';
import { compareTicketPriority, resolveTicketProjects } from './selection.ts';
import { TicketStatus, type ProjectTicket, type Ticket, type TicketGraph, type TicketReadiness } from './types.ts';

/**
 * Validate parsed tickets and analyze dependencies for the entire workspace.
 * @throws If project ownership or a dependency graph invariant is invalid.
 */
export function buildTicketGraph(tickets: readonly Ticket[], catalog: ProjectCatalog): TicketGraph {
  const resolved = resolveTicketProjects(tickets, catalog);
  const byId = new Map(resolved.map(ticket => [ticket.id, ticket]));
  const edges = resolved.flatMap(ticket => ticket.blockedBy.map(from => ({ from, to: ticket.id })));

  try {
    const { incoming, outgoing } = buildDirectedGraph(resolved.map(ticket => ticket.id), edges);
    const readiness = new Map<string, TicketReadiness>();
    for (const [id, dependencies] of incoming) {
      const ticket = byId.get(id);
      if (ticket) readiness.set(id, analyzeReadiness(ticket, dependencies, byId));
    }

    return { byId, blockedBy: incoming, blocks: outgoing, readiness };
  } catch (cause) {
    if (!(cause instanceof GraphError)) throw cause;

    throw new Error(describeIssue(cause.issue, tickets, byId), { cause });
  }
}

/** Return ready tickets in priority order, optionally scoped by the caller's view. */
export function getReadyTickets(
  graph: TicketGraph,
  include: (ticket: ProjectTicket) => boolean = () => true,
): readonly ProjectTicket[] {
  return [...graph.byId.values()]
    .filter(ticket => graph.readiness.get(ticket.id)?.state === 'ready' && include(ticket))
    .sort(compareTicketPriority);
}

function analyzeReadiness(
  ticket: ProjectTicket,
  dependencies: readonly string[],
  byId: ReadonlyMap<string, ProjectTicket>,
): TicketReadiness {
  if (ticket.status !== TicketStatus.open) return { state: ticket.status };

  const unsatisfiedDependencies = dependencies.filter(id => byId.get(id)?.status !== TicketStatus.done);
  if (unsatisfiedDependencies.length === 0) return { state: 'ready' };

  return { state: 'blocked', unsatisfiedDependencies };
}

function describeIssue(issue: GraphIssue, tickets: readonly Ticket[], byId: ReadonlyMap<string, ProjectTicket>): string {
  function owner(id: string): string {
    const ticket = byId.get(id);
    if (!ticket) return JSON.stringify(id);

    return `${JSON.stringify(id)} at ${JSON.stringify(ticket.sourcePath)}`;
  }

  switch (issue.kind) {
    case 'duplicate-node': {
      const paths = tickets.filter(ticket => ticket.id === issue.id)
        .map(ticket => ticket.sourcePath).sort().map(path => JSON.stringify(path));
      return `Duplicate ticket ID ${JSON.stringify(issue.id)} in ${paths.join(', ')}.`;
    }
    case 'unknown-endpoint':
      return `Ticket ${owner(issue.edge.to)} lists missing dependency ${JSON.stringify(issue.id)} in blockedBy.`;
    case 'duplicate-edge':
      return `Ticket ${owner(issue.edge.to)} lists dependency ${JSON.stringify(issue.edge.from)} more than once in blockedBy.`;
    case 'self-edge':
      return `Ticket ${owner(issue.edge.to)} lists itself in blockedBy.`;
    case 'cycle':
      return `Dependency cycle: ${issue.path.map(owner).join(' → ')}. Remove or replace a blockedBy entry in this cycle.`;
  }
}
