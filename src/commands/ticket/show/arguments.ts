import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import { parseDocumentId } from '../../document-arguments.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

/** Options accepted by ticket show. */
export const showOptions = {
  json: { type: 'boolean', help: 'Print the ticket as JSON' },
} as const satisfies CommandOptions;

/** Parse a ticket ID and output format. */
export function parseShowArguments(
  args: CommandOptionArguments<typeof showOptions>,
): ParsedArguments<{ id: string; json: boolean }> {
  return parseDocumentId(args) ?? {
    kind: ArgumentResultKind.error,
    text: 'ticket show requires exactly one nonblank ticket ID.',
  };
}
