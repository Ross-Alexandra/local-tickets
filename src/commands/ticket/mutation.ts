import type { ProjectContext } from '../../extensions/config/index.ts';
import type { TicketMutation } from '../../extensions/tickets/index.ts';
import type { PendingRetention } from '../../extensions/workspace/index.ts';
import type { CommandContext } from '../command.ts';
import { formatJson } from '../document-output.ts';
import { reportRetention } from '../retention-output.ts';
import { runWorkspaceMutation } from '../workspace.ts';
import { formatTicketSummary, ticketSummary } from './output.ts';

/** Run a ticket write and report its result, optionally prefixing human output with a confirmation. */
export function runTicketMutation(
  context: CommandContext,
  json: boolean,
  mutate: (context: ProjectContext) => TicketMutation & { retention?: PendingRetention },
  confirmation = '',
): number {
  return runWorkspaceMutation(context, mutate, ({ ticket, graph, retention }, io) => {
    const updated = graph.byId.get(ticket.id);
    if (updated === undefined) throw new Error(`Missing committed ticket ${JSON.stringify(ticket.id)}.`);

    const summary = ticketSummary(updated, graph);
    io.stdout(json ? formatJson(summary) : confirmation + formatTicketSummary(summary));
    reportRetention(io, retention, json);
    return 0;
  });
}
