/** Writers supplied by the CLI or a test for the two output streams. */
export interface CommandIO {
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

/** A registry entry with a help description and a raw-argument entry point. */
export interface Command {
  description: string;
  usage?: string;
  optionsHelp?: string;
  subcommands?: ReadonlyMap<string, Command>;
  run(rawArgs: string[], context: CommandContext): number;
}

/** Bind a parser to its typed handler and invoke the handler only when parsing succeeds. */
export function defineCommand<Arguments>(definition: {
  description: string;
  usage?: string;
  optionsHelp?: string;
  parseArguments(rawArgs: string[]): ParsedArguments<Arguments>;
  run(values: NoInfer<Arguments>, context: CommandContext): number;
}): Command {
  return {
    description: definition.description,
    ...(definition.usage === undefined ? {} : { usage: definition.usage }),
    ...(definition.optionsHelp === undefined ? {} : { optionsHelp: definition.optionsHelp }),
    run(rawArgs, context) {
      const parsed = definition.parseArguments(rawArgs);
      if (parsed.kind === ArgumentResultKind.error) return reportUsageError(context.io, parsed.text);

      return definition.run(parsed.values, context);
    },
  };
}

/** Write a usage diagnostic and return the CLI's usage error status. */
export function reportUsageError(io: CommandIO, message: string, group?: string): number {
  const invocation = group === undefined ? 'local-tickets' : `local-tickets ${group}`;
  io.stderr(`local-tickets: ${message}\nRun ${invocation} --help for usage.\n`);
  return 1;
}
