import { ArgumentResultKind, type ParsedArguments } from '../command.ts';
import { parseCommandOptions } from '../options.ts';

/** Parse the output format for workspace validation. */
export function parseValidateArguments(args: string[]): ParsedArguments<{ json: boolean }> {
  const result = parseCommandOptions(args, { json: { type: 'boolean' } });
  if (result.kind === ArgumentResultKind.error) return result;

  const { positionals, values } = result.values;
  if (positionals.length !== 0) return { kind: ArgumentResultKind.error, text: 'validate takes no positional arguments.' };

  return { kind: ArgumentResultKind.parsed, values: { json: values.json ?? false } };
}
