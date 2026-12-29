#!/usr/bin/env node
import process from 'node:process';
import { parseInvocation } from './arguments.ts';
import { ArgumentResultKind, reportUsageError, type CommandContext, type CommandIO } from './commands/command.ts';
import { commands } from './commands/index.ts';

/** Route an invocation to its handler and return the exit status. */
function dispatch(
  args: string[],
  io: CommandIO,
): number {
  const parsed = parseInvocation(args);
  if (parsed.kind === ArgumentResultKind.error) return reportUsageError(io, parsed.text);

  const { name, args: commandArgs, root, helpForInvocation } = parsed.values;
  const handler = commands.get(name);
  if (!handler) return reportUsageError(io, `Unknown command ${JSON.stringify(name)}.`);

  const context: CommandContext = { io };
  if (root !== undefined) context.root = root;
  if (helpForInvocation) context.helpForInvocation = true;

  return handler.run(commandArgs, context);
}

process.exitCode = dispatch(process.argv.slice(2), {
  stdoutIsTTY: process.stdout.isTTY === true,
  stdout: text => { process.stdout.write(text); },
  stderr: text => { process.stderr.write(text); },
});
