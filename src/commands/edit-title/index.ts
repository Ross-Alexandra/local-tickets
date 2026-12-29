import { editTicketTitle } from '../../extensions/tickets/index.ts';
import { editProjectTitle } from '../../extensions/workspace/index.ts';
import { defineCommand } from '../command.ts';
import { runProjectMutation } from '../project/mutation.ts';
import { runTicketMutation } from '../ticket/mutation.ts';
import { parseEditTitleArguments } from './arguments.ts';

/** Edit a title in the explicitly selected namespace. */
export const editTitleCommand = defineCommand({
  description: 'Update a ticket or project title and Markdown heading',
  usage: 'edit-title <ticket|project> <id> <title>',
  options: {},
  parseArguments: parseEditTitleArguments,
  run({ entity, id, title }, context) {
    if (entity === 'ticket') {
      return runTicketMutation(context, false, workspace => editTicketTitle(workspace, id, title));
    }

    return runProjectMutation(context, false, workspace => editProjectTitle(workspace, id, title));
  },
});
