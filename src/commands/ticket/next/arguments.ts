import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

/** Options accepted by ticket next. */
export const nextOptions = {
  project: { type: 'string', valueName: 'ID', help: 'Filter to one project' },
  json: { type: 'boolean', help: 'Print the selected ticket or null as JSON' },
} as const satisfies CommandOptions;

/** Parse the optional project scope and output format for ticket selection. */
export function parseNextArguments(
  { positionals, values }: CommandOptionArguments<typeof nextOptions>,
): ParsedArguments<{ project: string | undefined; json: boolean }> {
  if (positionals.length !== 0) return { kind: ArgumentResultKind.error, text: 'ticket next takes no positional arguments.' };

  const { project } = values;
  if (project?.trim() === '') return { kind: ArgumentResultKind.error, text: '--project requires a nonblank project ID.' };

  return { kind: ArgumentResultKind.parsed, values: { project, json: values.json ?? false } };
}
