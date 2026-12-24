import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';
import { parseBasePriority } from '../priority-value.ts';

/** Options accepted when updating a ticket's base priority. */
export const priorityOptions = {
  json: { type: 'boolean', help: 'Print the updated ticket as JSON' },
} as const satisfies CommandOptions;

/** Validate the ticket ID and base priority before loading the workspace. */
export function parsePriorityArguments(
  { positionals, values }: CommandOptionArguments<typeof priorityOptions>,
): ParsedArguments<{ id: string; priority: number; json: boolean }> {
  const [id, value] = positionals;
  if (positionals.length !== 2 || id === undefined || id.trim() === '' || value === undefined) {
    return { kind: ArgumentResultKind.error, text: 'ticket priority requires a nonblank ticket ID and a priority value.' };
  }

  const priority = parseBasePriority(value);
  if (priority === undefined) {
    return { kind: ArgumentResultKind.error, text: 'Priority must be a non-negative safe integer.' };
  }

  return { kind: ArgumentResultKind.parsed, values: { id, priority, json: values.json ?? false } };
}
