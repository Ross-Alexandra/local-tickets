import { documentTitleHeading } from '../../../extensions/documents/index.ts';
import { createTicket, TicketStatus } from '../../../extensions/tickets/index.ts';
import { defineCommand } from '../../command.ts';
import { runTicketMutation } from '../mutation.ts';
import { addOptions, parseAddArguments } from './arguments.ts';

/** Create an open ticket in the selected project. */
export const addCommand = defineCommand({
  description: 'Create a ticket',
  usage: 'ticket add <title>',
  options: addOptions,
  parseArguments: parseAddArguments,
  run({ json, ...fields }, context) {
    const body = initialBody(fields.title);

    return runTicketMutation(context, json, projectContext => createTicket(projectContext, {
      ...fields,
      status: TicketStatus.open,
      blockedBy: [],
      createdAt: new Date().toISOString(),
      body,
    }));
  },
});

function initialBody(title: string): string {
  return `\n\n${documentTitleHeading(title)}\n\nDescribe the work to be done.\n\n## Acceptance criteria\n\n- [ ] Describe what must be true when the work is complete.\n`;
}
