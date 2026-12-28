import type { parseArgs } from 'node:util';

/** A CLI flag's parser type, optional short alias, and required help text. */
export type CommandOption = {
  short?: string;
  help: string;
} & (
  | { type: 'boolean'; valueName?: never }
  | { type: 'string'; multiple?: boolean; valueName?: string }
);

/** Option definitions keyed by their long flag names. */
export type CommandOptions = Readonly<Record<string, CommandOption>>;

/** Option values and positional operands passed to a command's argument validator. */
export type CommandOptionArguments<Options extends CommandOptions> = ReturnType<
  typeof parseArgs<{ options: Options; allowPositionals: true }>
>;
