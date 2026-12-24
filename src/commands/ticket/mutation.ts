import { loadProjectContext, type ProjectContext } from '../../extensions/config/index.ts';
import type { TicketMutation } from '../../extensions/tickets/index.ts';
import type { CommandContext } from '../command.ts';
import { formatTicketSummary, ticketSummary } from './output.ts';

/** Run a ticket write and report its result, optionally prefixing human output with a confirmation. */
export function runTicketMutation(
  { root, io }: CommandContext,
  json: boolean,
  mutate: (context: ProjectContext) => TicketMutation,
  confirmation = '',
): number {
  let mutation: TicketMutation;
  try {
    mutation = mutate(loadProjectContext(root === undefined ? undefined : { root }));
  } catch (error) {
    if (!(error instanceof Error)) throw error;

    io.stderr(`local-tickets: ${error.message}\n`);
    return 1;
  }

  const { ticket, graph } = mutation;
  const updated = graph.byId.get(ticket.id);
  if (updated === undefined) throw new Error(`Missing committed ticket ${JSON.stringify(ticket.id)}.`);

  const summary = ticketSummary(updated, graph);
  io.stdout(json ? `${JSON.stringify(summary)}\n` : confirmation + formatTicketSummary(summary));
  return 0;
}
