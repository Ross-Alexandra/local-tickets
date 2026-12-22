#!/usr/bin/env node
import process from 'node:process';
import { parseInvocation } from './arguments.ts';
import { reportUsageError, type CommandIO } from './commands/command.ts';
import { commands } from './commands/index.ts';

/** Route an invocation to its handler and return the exit status. */
function dispatch(
  args: string[],
  io: CommandIO,
): number {
  const parsed = parseInvocation(args);
  if (parsed.kind === 'error') return reportUsageError(io, parsed.text);

  const { name, args: commandArgs, root } = parsed.values;
  const handler = commands.get(name);
  if (!handler) return reportUsageError(io, `Unknown command ${JSON.stringify(name)}.`);

  return handler.run(commandArgs, root === undefined ? { io } : { io, root });
}

process.exitCode = dispatch(process.argv.slice(2), {
  stdout: text => { process.stdout.write(text); },
  stderr: text => { process.stderr.write(text); },
});
