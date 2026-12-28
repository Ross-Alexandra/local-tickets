import { TicketStatus } from '../../../extensions/tickets/index.ts';
import { transitionWorkspaceTicket } from '../../../extensions/workspace/index.ts';
import { ArgumentResultKind, defineCommand } from '../../command.ts';
import { parseDocumentId } from '../../document-arguments.ts';
import { runTicketMutation } from '../mutation.ts';
import { lifecycleOptions } from './arguments.ts';

/** Move an open ticket to doing. */
export const startCommand = defineLifecycleCommand('start', 'Start an open ticket', TicketStatus.doing);

/** Move a ticket in progress to done. */
export const doneCommand = defineLifecycleCommand('done', 'Complete a ticket in progress', TicketStatus.done);

/** Cancel an open ticket or a ticket in progress. */
export const cancelCommand = defineLifecycleCommand('cancel', 'Cancel a ticket', TicketStatus.cancelled);

/** Move a completed or cancelled ticket back to open. */
export const reopenCommand = defineLifecycleCommand('reopen', 'Reopen a done or cancelled ticket', TicketStatus.open);

function defineLifecycleCommand(name: string, description: string, status: TicketStatus) {
  return defineCommand({
    description,
    usage: `ticket ${name} <id>`,
    options: lifecycleOptions,
    parseArguments: args => parseDocumentId(args) ?? {
      kind: ArgumentResultKind.error,
      text: `ticket ${name} requires exactly one nonblank ticket ID.`,
    },
    run({ id, json }, context) {
      return runTicketMutation(context, json, workspace => transitionWorkspaceTicket(workspace, id, status));
    },
  });
}
