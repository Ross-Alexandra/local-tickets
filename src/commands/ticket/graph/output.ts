import type { TicketGraph } from '../../../extensions/tickets/index.ts';
import { ticketSummary } from '../output.ts';
import type { GraphOutput } from './types.ts';

/** Order nodes by ID and edges by blocker, then by dependent. */
export function graphOutput(graph: TicketGraph): GraphOutput {
  const nodes = [...graph.byId.values()]
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    .map(ticket => ticketSummary(ticket, graph));

  // The validated graph already lists each ticket's dependents in ID order.
  const edges = nodes.flatMap(({ id, blocks }) => blocks.map(to => ({ from: id, to })));
  return { nodes, edges };
}
