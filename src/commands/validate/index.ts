import { defineCommand } from '../command.ts';
import { withWorkspace } from '../workspace.ts';
import { parseValidateArguments } from './arguments.ts';

/** Validate workspace configuration, projects, ticket metadata, and dependencies. */
export const validateCommand = defineCommand({
  description: 'Validate the workspace',
  usage: 'validate [--json]',
  optionsHelp: '  --json  Print a validation summary as JSON',
  parseArguments: parseValidateArguments,
  run({ json }, context) {
    return withWorkspace(context, ({ catalog, graph }, io) => {
      const projects = catalog.byId.size;
      const tickets = graph.byId.size;
      if (json) {
        io.stdout(`${JSON.stringify({ valid: true, projects, tickets })}\n`);
      } else {
        io.stdout(`Workspace is valid (${projects} projects, ${tickets} tickets).\n`);
      }

      return 0;
    });
  },
});
