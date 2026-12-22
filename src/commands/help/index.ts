import { defineCommand, reportUsageError, type Command, type CommandIO } from '../command.ts';

const optionsHelp = `Options:
  -h, --help       Show this help
  -v, --version    Show the installed version
      --root PATH  Set the project root (reserved for workspace commands)
`;

/** Create the help command using the registry it describes. */
export function createHelpCommand(registry: ReadonlyMap<string, Command>): Command {
  return defineCommand({
    usage: 'help [command]',
    description: 'Show help for the CLI or a command',
    parseArguments(args) {
      if (args.length > 1) return { kind: 'error', text: 'Usage: local-tickets help [command]' };

      return { kind: 'parsed', values: args[0] };
    },
    run(name, { io }) {
      if (name === undefined) return showHelp(registry, io);

      const command = registry.get(name);
      if (!command) return reportUsageError(io, `Unknown command ${JSON.stringify(name)}.`);

      io.stdout(`Usage: local-tickets ${command.usage ?? name}\n\n${command.description}\n`);
      return 0;
    },
  });
}

/** Render top-level usage and list the commands in the supplied registry. */
function showHelp(registry: ReadonlyMap<string, Command>, io: CommandIO): number {
  if (registry.size === 0) {
    io.stdout(`Usage: local-tickets [options]\n\n${optionsHelp}`);
    return 0;
  }

  const nameWidth = Math.max(...Array.from(registry.keys(), name => name.length));
  const commandsHelp = Array.from(
    registry,
    ([name, command]) => `  ${name.padEnd(nameWidth)}  ${command.description}`,
  ).join('\n');

  io.stdout(`Usage: local-tickets [options] [command]\n\n${optionsHelp}\nCommands:\n${commandsHelp}\n`);
  return 0;
}
