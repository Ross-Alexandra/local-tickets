import { cleanWorkspace } from '../../extensions/workspace/index.ts';
import { defineCommand } from '../command.ts';
import { formatRetention } from '../retention-output.ts';
import { runWorkspaceMutation } from '../workspace.ts';
import { cleanOptions, parseCleanArguments } from './arguments.ts';

/** Reconcile pending retention for the workspace. */
export const cleanCommand = defineCommand({
  description: 'Apply pending ticket and project retention',
  usage: 'clean',
  options: cleanOptions,
  parseArguments: parseCleanArguments,
  run({ dryRun }, context) {
    return runWorkspaceMutation(context, workspace => cleanWorkspace(workspace, dryRun), ({ actions, pending }, io) => {
      for (const action of actions) io.stdout(formatRetention(action, dryRun));
      for (const action of pending) io.stdout(formatRetention(action));
      if (actions.length === 0 && pending.length === 0) io.stdout('No pending retention.\n');

      return 0;
    });
  },
});
