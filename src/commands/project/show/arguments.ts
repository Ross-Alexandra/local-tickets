import { ArgumentResultKind } from '../../command.ts';
import { parseDocumentId } from '../../document-arguments.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

/** Options accepted by project show. */
export const showOptions = {
  json: { type: 'boolean', help: 'Print the project as JSON' },
} as const satisfies CommandOptions;

/** Parse the project ID and output format. */
export function parseShowArguments(args: CommandOptionArguments<typeof showOptions>) {
  return parseDocumentId(args) ?? {
    kind: ArgumentResultKind.error,
    text: 'project show requires exactly one nonblank project ID.',
  };
}
