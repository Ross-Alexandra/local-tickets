import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

const defaultPriority = 2;

/** Options accepted when creating a ticket. */
export const addOptions = {
  priority: { type: 'string', valueName: 'N', help: `Set the base priority (default ${defaultPriority})` },
  id: { type: 'string', valueName: 'ID', help: 'Use an explicit ticket ID' },
  project: { type: 'string', valueName: 'ID', help: 'Select the owning project' },
  json: { type: 'boolean', help: 'Print the created ticket as JSON' },
} as const satisfies CommandOptions;

interface AddArguments {
  title: string;
  priority: number;
  id?: string;
  project?: string;
  json: boolean;
}

/** Validate the title and creation options before loading the workspace. */
export function parseAddArguments(
  { positionals, values }: CommandOptionArguments<typeof addOptions>,
): ParsedArguments<AddArguments> {
  const [title] = positionals;
  if (positionals.length !== 1 || title === undefined || title.trim() === '' || /[\r\n\u2028\u2029]/u.test(title)) {
    return { kind: ArgumentResultKind.error, text: 'ticket add requires one nonblank, single-line title.' };
  }

  const { id, project } = values;
  if (id?.trim() === '') return { kind: ArgumentResultKind.error, text: '--id requires a nonblank ticket ID.' };
  if (project?.trim() === '') return { kind: ArgumentResultKind.error, text: '--project requires a nonblank project ID.' };

  const priority = values.priority === undefined ? defaultPriority : Number(values.priority);
  if (values.priority !== undefined && (!/^[0-9]+$/u.test(values.priority) || !Number.isSafeInteger(priority))) {
    return { kind: ArgumentResultKind.error, text: '--priority must be a non-negative safe integer.' };
  }

  return {
    kind: ArgumentResultKind.parsed,
    values: {
      title: title.trim(),
      priority,
      ...(id === undefined ? {} : { id }),
      ...(project === undefined ? {} : { project }),
      json: values.json ?? false,
    },
  };
}
