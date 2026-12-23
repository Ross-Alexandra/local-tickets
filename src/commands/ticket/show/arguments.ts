import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import { parseCommandOptions } from '../../options.ts';

/** Parse a ticket ID and output format. */
export function parseShowArguments(args: string[]): ParsedArguments<{ id: string; json: boolean }> {
  const result = parseCommandOptions(args, { json: { type: 'boolean' } });
  if (result.kind === ArgumentResultKind.error) return result;

  const { positionals, values } = result.values;
  const [id] = positionals;
  if (positionals.length !== 1 || id === undefined || id.trim() === '') {
    return { kind: ArgumentResultKind.error, text: 'ticket show requires exactly one nonblank ticket ID.' };
  }

  return { kind: ArgumentResultKind.parsed, values: { id, json: values.json ?? false } };
}
