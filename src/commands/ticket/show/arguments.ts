import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

/** Options accepted by ticket show. */
export const showOptions = {
  json: { type: 'boolean', help: 'Print the ticket as JSON' },
} as const satisfies CommandOptions;

/** Parse a ticket ID and output format. */
export function parseShowArguments(
  { positionals, values }: CommandOptionArguments<typeof showOptions>,
): ParsedArguments<{ id: string; json: boolean }> {
  const [id] = positionals;
  if (positionals.length !== 1 || id === undefined || id.trim() === '') {
    return { kind: ArgumentResultKind.error, text: 'ticket show requires exactly one nonblank ticket ID.' };
  }

  return { kind: ArgumentResultKind.parsed, values: { id, json: values.json ?? false } };
}
