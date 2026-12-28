import { applyInitialization, planInitialization, WORKSPACE_MANIFEST } from '../../extensions/initialization/index.ts';
import { defineCommand } from '../command.ts';
import { initOptions, parseInitArguments } from './arguments.ts';

/** Initialize the workspace without modifying root instructions. */
export const initCommand = defineCommand({
  description: 'Initialize or repair a Local Tickets workspace',
  usage: 'init',
  options: initOptions,
  optionUsage: 'summary',
  parseArguments: parseInitArguments,
  run(options, { io, root }) {
    try {
      const plan = planInitialization(options, root);
      applyInitialization(plan);

      const path = plan.workspace;
      const { agents, launcher } = WORKSPACE_MANIFEST.files;
      io.stdout(plan.files.length || plan.directories.length ? 'Initialized workspace.\n' : 'Workspace is up to date.\n');
      io.stdout('Optional line for the root AGENTS.md:\n');
      io.stdout(`Project work is tracked under \`${path}/\`; see \`${path}/${agents.path}\` and use \`./${path}/${launcher.path}\`.\n`);
      return 0;
    } catch (error) {
      if (!(error instanceof Error)) throw error;

      io.stderr(`local-tickets: ${error.message}\n`);
      return 1;
    }
  },
});
