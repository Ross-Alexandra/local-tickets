import { normalizeDocumentTitle } from '../../../extensions/documents/index.ts';
import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';
import { parseBasePriority } from '../priority-value.ts';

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
  const title = normalizeDocumentTitle(positionals[0]);
  if (positionals.length !== 1 || title === undefined) {
    return { kind: ArgumentResultKind.error, text: 'ticket add requires one nonblank, single-line title.' };
  }

  const { id, project } = values;
  if (id?.trim() === '') return { kind: ArgumentResultKind.error, text: '--id requires a nonblank ticket ID.' };
  if (project?.trim() === '') return { kind: ArgumentResultKind.error, text: '--project requires a nonblank project ID.' };

  const priority = values.priority === undefined ? defaultPriority : parseBasePriority(values.priority);
  if (priority === undefined) {
    return { kind: ArgumentResultKind.error, text: '--priority must be a non-negative safe integer.' };
  }

  return {
    kind: ArgumentResultKind.parsed,
    values: {
      title,
      priority,
      ...(id === undefined ? {} : { id }),
      ...(project === undefined ? {} : { project }),
      json: values.json ?? false,
    },
  };
}
