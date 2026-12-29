import { relative, sep } from 'node:path';
import { cleanWorkspace } from '../../extensions/workspace/index.ts';
import { defineCommand } from '../command.ts';
import { formatRetention } from '../retention-output.ts';
import { runWorkspaceMutation } from '../workspace.ts';
import { cleanOptions, parseCleanArguments } from './arguments.ts';

/** Apply configured retention and reconcile ticket locations. */
export const cleanCommand = defineCommand({
  description: 'Apply retention and move tickets to the configured layout (grouped by project by default)',
  usage: 'clean',
  options: cleanOptions,
  parseArguments: parseCleanArguments,
  run({ dryRun }, context) {
    return runWorkspaceMutation(context, workspace => ({
      directory: workspace.directory,
      ...cleanWorkspace(workspace, dryRun),
    }), ({ directory, actions, pending, moves }, io) => {
      const display = (path: string) => JSON.stringify(relative(directory, path).split(sep).join('/'));
      for (const action of actions) io.stdout(formatRetention(action, dryRun));
      for (const { id, sourcePath, destination } of moves) {
        io.stdout(`${dryRun ? 'Would move' : 'Moved'} ticket ${JSON.stringify(id)} from ${display(sourcePath)} to ${display(destination)}.\n`);
      }
      for (const action of pending) io.stdout(formatRetention(action));
      if (actions.length === 0 && moves.length === 0 && pending.length === 0) io.stdout('No pending cleanup.\n');

      return 0;
    });
  },
});
