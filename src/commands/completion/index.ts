import { defineCommand, type Command } from '../command.ts';
import { parseCompletionArguments } from './arguments.ts';
import { generateBashCompletion } from './bash.ts';

/** Generate completion from the same registry used for dispatch and help. */
export function createCompletionCommand(registry: ReadonlyMap<string, Command>): Command {
  return defineCommand({
    usage: 'completion bash',
    description: 'Print a Bash completion script',
    parseArguments: parseCompletionArguments,
    run(_shell, { io }) {
      io.stdout(generateBashCompletion(registry));
      return 0;
    },
  });
}
