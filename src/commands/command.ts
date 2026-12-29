import { parseArgs, types } from 'node:util';
import { globalOptionNames } from './global-options.ts';
import type { CommandOptionArguments, CommandOptions } from './options.ts';

/** Writers supplied by the CLI or a test for the two output streams. */
export interface CommandIO {
  readonly stdoutIsTTY: boolean;
  stdout(text: string): void;
  stderr(text: string): void;
}

/** Global options and I/O available to a command after CLI dispatch. */
export interface CommandContext {
  root?: string;

  /** Help requested through a flag, so the supplied command path may include operands. */
  helpForInvocation?: true;
  io: CommandIO;
}

/** Outcomes from parsing command arguments. */
export const ArgumentResultKind = {
  parsed: 'parsed',
  error: 'error',
} as const;

/** Validated arguments for a handler or an error message for the caller. */
export type ParsedArguments<Arguments> =
  | { kind: typeof ArgumentResultKind.parsed; values: Arguments }
  | { kind: typeof ArgumentResultKind.error; text: string };

/** A registry entry with help metadata and a raw-argument entry point. */
export interface Command {
  description: string;
  usage?: string;
  options?: CommandOptions;
  optionUsage?: 'inline' | 'summary';
  subcommands?: ReadonlyMap<string, Command>;
  run(rawArgs: string[], context: CommandContext): number;
}

interface CommandDefinition<Arguments> {
  description: string;
  usage?: string;
  run(values: NoInfer<Arguments>, context: CommandContext): number;
}

type RawCommandDefinition<Arguments> = CommandDefinition<Arguments> & {
  parseArguments(rawArgs: string[]): ParsedArguments<Arguments>;
};

type OptionCommandDefinition<Options extends CommandOptions, Arguments> = CommandDefinition<Arguments> & {
  options: Options;
  optionUsage?: 'inline' | 'summary';
  parseArguments: (args: CommandOptionArguments<NoInfer<Options>>) => ParsedArguments<Arguments>;
};

/** Parse the registered options before passing their typed values to the validator and handler. */
export function defineCommand<const Options extends CommandOptions, Arguments>(
  definition: OptionCommandDefinition<Options, Arguments>,
): Command;

/** Bind a raw-argument parser to its typed handler for commands without option definitions. */
export function defineCommand<Arguments>(definition: RawCommandDefinition<Arguments> & { options?: never }): Command;

export function defineCommand<const Options extends CommandOptions, Arguments>(
  definition: RawCommandDefinition<Arguments> | OptionCommandDefinition<Options, Arguments>,
): Command {
  return {
    description: definition.description,
    ...(definition.usage === undefined ? {} : { usage: definition.usage }),
    ...('options' in definition
      ? { options: definition.options, optionUsage: definition.optionUsage ?? 'inline' }
      : {}),
    run(rawArgs, context) {
      const parsed = parseCommandArguments(definition, rawArgs);
      if (parsed.kind === ArgumentResultKind.error) return reportUsageError(context.io, parsed.text);

      return definition.run(parsed.values, context);
    },
  };
}

/** Write a usage diagnostic and return the CLI's usage error status. */
export function reportUsageError(io: CommandIO, message: string, group?: string): number {
  const invocation = group === undefined ? 'local-tickets' : `local-tickets ${group}`;
  io.stderr(`local-tickets: ${message}\nRun ${invocation} --${globalOptionNames.help} for usage.\n`);
  return 1;
}

function parseCommandArguments<Options extends CommandOptions, Arguments>(
  definition: RawCommandDefinition<Arguments> | OptionCommandDefinition<Options, Arguments>,
  rawArgs: string[],
): ParsedArguments<Arguments> {
  if (!('options' in definition)) return definition.parseArguments(rawArgs);

  let args;
  try {
    args = parseArgs({ args: rawArgs, options: definition.options, allowPositionals: true });
  } catch (error) {
    if (!types.isNativeError(error) || error.name !== 'TypeError') throw error;
    return { kind: ArgumentResultKind.error, text: error.message };
  }

  return definition.parseArguments(args);
}
