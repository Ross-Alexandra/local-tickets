import { addTicketDependency, removeTicketDependency } from '../../../extensions/tickets/index.ts';
import { defineCommand } from '../../command.ts';
import { runTicketMutation } from '../mutation.ts';
import { blockOptions, parseBlockArguments, parseUnblockArguments, unblockOptions } from './arguments.ts';

/** Make the given ticket depend on another ticket. */
export const blockCommand = defineCommand({
  description: 'Make <id> depend on the ticket specified by --on',
  usage: 'ticket block <id> --on <dependency>',
  optionUsage: 'summary',
  options: blockOptions,
  parseArguments: parseBlockArguments,
  run({ id, dependency, json }, context) {
    return runTicketMutation(
      context,
      json,
      projectContext => addTicketDependency(projectContext, id, dependency),
      `${JSON.stringify(id)} now depends on ${JSON.stringify(dependency)}.\n`,
    );
  },
});

/** Remove a prerequisite from the given ticket. */
export const unblockCommand = defineCommand({
  description: 'Remove the dependency of <id> on the ticket specified by --from',
  usage: 'ticket unblock <id> --from <dependency>',
  optionUsage: 'summary',
  options: unblockOptions,
  parseArguments: parseUnblockArguments,
  run({ id, dependency, json }, context) {
    return runTicketMutation(
      context,
      json,
      projectContext => removeTicketDependency(projectContext, id, dependency),
      `${JSON.stringify(id)} no longer depends on ${JSON.stringify(dependency)}.\n`,
    );
  },
});
