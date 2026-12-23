import { ArgumentResultKind, defineCommand, reportUsageError, type Command, type CommandIO } from '../command.ts';
import { globalOptions } from '../global-options.ts';
import type { CommandOption } from '../options.ts';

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
  const optionsHelp = formatOptions(Object.entries(globalOptions));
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

  const options = Object.entries(command.options ?? {});
  const usage = formatUsage(command, names, options);
  let text = `Usage: local-tickets ${usage}\n\n${command.description}\n`;
  if (options.length > 0) text += `\n${formatOptions(options)}`;
  if (entries !== undefined && entries.size > 0) text += `\n${formatCommands(entries)}`;
  io.stdout(text);
  return 0;
}

function formatUsage(command: Command, names: string[], options: [string, CommandOption][]): string {
  const base = command.usage ?? names.join(' ');
  if (options.length === 0) return base;
  if (command.optionUsage === 'summary') return `${base} [options]`;

  const flags = options.map(([name, option]) => `[${formatLongOption(name, option)}]`);
  return [base, ...flags].join(' ');
}

function formatOptions(options: [string, CommandOption][]): string {
  const hasShortAliases = options.some(([, option]) => option.short !== undefined);
  const rows = options.map(([name, option]) => {
    const long = formatLongOption(name, option);
    const label = option.short === undefined ? `${hasShortAliases ? '    ' : ''}${long}` : `-${option.short}, ${long}`;
    return { label, help: option.help };
  });

  const width = Math.max(...rows.map(({ label }) => label.length));
  const lines = rows.map(({ label, help }) => `  ${label.padEnd(width)}  ${help}`);
  return `Options:\n${lines.join('\n')}\n`;
}

function formatLongOption(name: string, option: CommandOption): string {
  return option.type === 'string' ? `--${name} ${option.valueName ?? 'VALUE'}` : `--${name}`;
}

function formatCommands(registry: ReadonlyMap<string, Command>): string {
  const nameWidth = Math.max(...Array.from(registry.keys(), name => name.length));
  const summaries = Array.from(
    registry,
    ([name, command]) => `  ${name.padEnd(nameWidth)}  ${command.description}`,
  ).join('\n');

  return `Commands:\n${summaries}\n`;
}
