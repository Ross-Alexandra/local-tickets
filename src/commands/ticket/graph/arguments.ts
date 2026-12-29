import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';
import { GraphFormat, isGraphFormat } from './types.ts';

const choices = Object.values(GraphFormat).join(', ');

/** Options accepted by ticket graph. */
export const graphOptions = {
  format: { type: 'string', valueName: 'FORMAT', help: `Output as ${choices} (default: terminal on TTY, mermaid otherwise)` },
} as const satisfies CommandOptions;

/** Validate the graph format before loading the workspace. */
export function parseGraphArguments(
  { positionals, values }: CommandOptionArguments<typeof graphOptions>,
): ParsedArguments<{ format: GraphFormat | undefined }> {
  if (positionals.length !== 0) return { kind: ArgumentResultKind.error, text: 'ticket graph takes no positional arguments.' };

  const { format } = values;
  if (format !== undefined && !isGraphFormat(format)) return { kind: ArgumentResultKind.error, text: `--format must be one of ${choices}.` };

  return { kind: ArgumentResultKind.parsed, values: { format } };
}
