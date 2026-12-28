import { listPendingRetention, loadWorkspaceFromContext } from '../../extensions/workspace/index.ts';
import { defineCommand } from '../command.ts';
import { formatRetention } from '../retention-output.ts';
import { runWorkspaceMutation } from '../workspace.ts';
import { validateOptions, parseValidateArguments } from './arguments.ts';

/** Validate workspace configuration, projects, ticket metadata, and dependencies. */
export const validateCommand = defineCommand({
  description: 'Validate the workspace',
  usage: 'validate',
  options: validateOptions,
  parseArguments: parseValidateArguments,
  run({ json }, context) {
    return runWorkspaceMutation(context, projectContext => {
      const workspace = loadWorkspaceFromContext(projectContext);
      return {
        projects: workspace.catalog.byId.size,
        tickets: workspace.graph.byId.size,
        pendingRetention: listPendingRetention(projectContext, workspace),
      };
    }, ({ projects, tickets, pendingRetention }, io) => {
      if (json) {
        io.stdout(`${JSON.stringify({ valid: true, projects, tickets, pendingRetention })}\n`);
      } else {
        io.stdout(`Workspace is valid (${projects} projects, ${tickets} tickets).\n`);
        for (const action of pendingRetention) {
          io.stdout(action.blockedBy
            ? formatRetention(action)
            : `Pending retention for ${action.entity} ${JSON.stringify(action.id)}: ${action.strategy}.\n`);
        }
      }

      return 0;
    });
  },
});
