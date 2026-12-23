import { ArgumentResultKind, defineCommand, reportUsageError, type Command, type CommandIO } from '../command.ts';

const optionsHelp = `Options:
  -h, --help       Show this help
  -v, --version    Show the installed version
      --root PATH  Set the project root
`;

/** Create the help command using the registry it describes. */
export function createHelpCommand(registry: ReadonlyMap<string, Command>): Command {
  return defineCommand({
    usage: 'help [command [subcommand ...]]',
    description: 'Show help for the CLI or a command',
    parseArguments(path) {
      return { kind: ArgumentResultKind.parsed, values: path };
    },
    run(path, { io, helpForInvocation }) {
      if (path.length === 0) return showHelp(registry, io);

      return showCommandHelp(registry, path, io, helpForInvocation ?? false);
    },
  });
}

/** Render top-level usage and list the commands in the supplied registry. */
function showHelp(registry: ReadonlyMap<string, Command>, io: CommandIO): number {
  if (registry.size === 0) {
    io.stdout(`Usage: local-tickets [options]\n\n${optionsHelp}`);
    return 0;
  }

  io.stdout(`Usage: local-tickets [options] [command]\n\n${optionsHelp}\n${formatCommands(registry)}`);
  return 0;
}

function showCommandHelp(
  registry: ReadonlyMap<string, Command>,
  path: string[],
  io: CommandIO,
  helpForInvocation: boolean,
): number {
  let entries: ReadonlyMap<string, Command> | undefined = registry;
  let command: Command | undefined;
  const names: string[] = [];
  for (const name of path) {
    const parent = names.join(' ');
    if (entries === undefined) {
      if (helpForInvocation) break;

      return reportUsageError(io, `Unexpected argument ${JSON.stringify(name)} after ${parent}.`);
    }

    command = entries.get(name);
    if (command === undefined) {
      const label = parent === '' ? 'command' : `${parent} subcommand`;
      return reportUsageError(io, `Unknown ${label} ${JSON.stringify(name)}.`, parent || undefined);
    }

    names.push(name);
    entries = command.subcommands;
  }

  if (command === undefined) return showHelp(registry, io);

  let text = `Usage: local-tickets ${command.usage ?? names.join(' ')}\n\n${command.description}\n`;
  if (command.optionsHelp !== undefined) text += `\nOptions:\n${command.optionsHelp}\n`;
  if (entries !== undefined && entries.size > 0) text += `\n${formatCommands(entries)}`;
  io.stdout(text);
  return 0;
}

function formatCommands(registry: ReadonlyMap<string, Command>): string {
  const nameWidth = Math.max(...Array.from(registry.keys(), name => name.length));
  const summaries = Array.from(
    registry,
    ([name, command]) => `  ${name.padEnd(nameWidth)}  ${command.description}`,
  ).join('\n');

  return `Commands:\n${summaries}\n`;
}
