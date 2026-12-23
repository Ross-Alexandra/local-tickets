import { reportUsageError, type Command } from './command.ts';

/** Register a named group whose child entries are shared by dispatch and help. */
export function defineCommandGroup(
  path: string,
  description: string,
  subcommands: ReadonlyMap<string, Command>,
): Command {
  return {
    description,
    usage: `${path} <command>`,
    subcommands,
    run(rawArgs, context) {
      const [name, ...args] = rawArgs;
      if (name === undefined) {
        return reportUsageError(context.io, `Expected a subcommand for ${path}.`, path);
      }

      const child = subcommands.get(name);
      if (child === undefined) {
        return reportUsageError(context.io, `Unknown ${path} subcommand ${JSON.stringify(name)}.`, path);
      }

      return child.run(args, context);
    },
  };
}
