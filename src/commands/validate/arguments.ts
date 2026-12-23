import { ArgumentResultKind, type ParsedArguments } from '../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../options.ts';

/** Options accepted by validate. */
export const validateOptions = {
  json: { type: 'boolean', help: 'Print a validation summary as JSON' },
} as const satisfies CommandOptions;

/** Parse the output format for workspace validation. */
export function parseValidateArguments(
  { positionals, values }: CommandOptionArguments<typeof validateOptions>,
): ParsedArguments<{ json: boolean }> {
  if (positionals.length !== 0) return { kind: ArgumentResultKind.error, text: 'validate takes no positional arguments.' };

  return { kind: ArgumentResultKind.parsed, values: { json: values.json ?? false } };
}
