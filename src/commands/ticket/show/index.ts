import { defineCommand } from '../../command.ts';
import { appendMarkdownBody, formatJson } from '../../document-output.ts';
import { withWorkspace } from '../../workspace.ts';
import { formatTicketSummary, ticketSummary } from '../output.ts';
import { showOptions, parseShowArguments } from './arguments.ts';

/** Show a ticket's summary, dependencies, and Markdown body. */
export const showCommand = defineCommand({
  description: 'Show a ticket by ID',
  usage: 'ticket show <id>',
  options: showOptions,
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
        io.stdout(formatJson({ ...summary, body }));
        return 0;
      }

      let text = formatTicketSummary(summary);
      if (summary.blockedBy.length > 0) text += `Blocked by ${summary.blockedBy.join(', ')}\n`;
      if (summary.blocks.length > 0) text += `Blocks ${summary.blocks.join(', ')}\n`;
      io.stdout(appendMarkdownBody(text, body));
      return 0;
    });
  },
});
