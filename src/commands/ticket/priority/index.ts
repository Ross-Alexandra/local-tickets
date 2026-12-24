import { updateTicket } from '../../../extensions/tickets/index.ts';
import { defineCommand } from '../../command.ts';
import { runTicketMutation } from '../mutation.ts';
import { parsePriorityArguments, priorityOptions } from './arguments.ts';

/** Set the base priority used to rank a ticket. */
export const priorityCommand = defineCommand({
  description: 'Set a ticket’s base priority to a non-negative safe integer',
  usage: 'ticket priority <id> <value>',
  options: priorityOptions,
  parseArguments: parsePriorityArguments,
  run({ id, priority, json }, context) {
    return runTicketMutation(context, json, projectContext => updateTicket(projectContext, id, { priority }));
  },
});
