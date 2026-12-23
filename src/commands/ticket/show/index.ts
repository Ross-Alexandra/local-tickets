import { defineCommand } from '../../command.ts';
import { withWorkspace } from '../../workspace.ts';
import { formatTicketSummary, ticketSummary } from '../output.ts';
import { parseShowArguments } from './arguments.ts';

/** Show a ticket's summary, dependencies, and Markdown body. */
export const showCommand = defineCommand({
  description: 'Show a ticket by ID',
  usage: 'ticket show <id> [--json]',
  optionsHelp: '  --json  Print the ticket as JSON',
  parseArguments: parseShowArguments,
  run({ id, json }, context) {
    return withWorkspace(context, ({ graph }, io) => {
      const ticket = graph.byId.get(id);
      if (ticket === undefined) {
        io.stderr(`local-tickets: Unknown ticket ${JSON.stringify(id)}.\n`);
        return 1;
      }

      const summary = ticketSummary(ticket, graph);
      const { body } = ticket;
      if (json) {
        io.stdout(`${JSON.stringify({ ...summary, body })}\n`);
        return 0;
      }

      let text = formatTicketSummary(summary);
      if (summary.blockedBy.length > 0) text += `Blocked by ${summary.blockedBy.join(', ')}\n`;
      if (summary.blocks.length > 0) text += `Blocks ${summary.blocks.join(', ')}\n`;
      if (body.length > 0) {
        text += `\n${body}`;
        if (!body.endsWith('\n')) text += '\n';
      }

      io.stdout(text);
      return 0;
    });
  },
});
