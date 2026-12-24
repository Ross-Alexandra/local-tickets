import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

/** Options shared by ticket lifecycle commands. */
export const lifecycleOptions = {
  json: { type: 'boolean', help: 'Print the updated ticket as JSON' },
} as const satisfies CommandOptions;

/** Parse the single ticket ID and output format for a lifecycle command. */
export function parseLifecycleArguments(
  { positionals, values }: CommandOptionArguments<typeof lifecycleOptions>,
  command: string,
): ParsedArguments<{ id: string; json: boolean }> {
  const [id] = positionals;
  if (positionals.length !== 1 || id === undefined || id.trim() === '') {
    return { kind: ArgumentResultKind.error, text: `ticket ${command} requires exactly one nonblank ticket ID.` };
  }

  return { kind: ArgumentResultKind.parsed, values: { id, json: values.json ?? false } };
}
