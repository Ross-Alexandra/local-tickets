import { normalizeDocumentTitle } from '../../../extensions/documents/index.ts';
import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

/** Options accepted when creating a project. */
export const addOptions = {
  title: { type: 'string', valueName: 'TITLE', help: 'Set the title (defaults to the project ID)' },
  prefix: { type: 'string', valueName: 'PREFIX', help: 'Set the ticket ID prefix (defaults to the uppercased project ID)' },
  json: { type: 'boolean', help: 'Print the created project as JSON' },
} as const satisfies CommandOptions;

interface AddArguments {
  id: string;
  title: string;
  prefix?: string;
  json: boolean;
}

/** Validate creation operands before loading the workspace. */
export function parseAddArguments(
  { positionals, values }: CommandOptionArguments<typeof addOptions>,
): ParsedArguments<AddArguments> {
  const [id] = positionals;
  if (positionals.length !== 1 || id === undefined || id.trim() === '') {
    return { kind: ArgumentResultKind.error, text: 'project add requires exactly one nonblank project ID.' };
  }

  const title = normalizeDocumentTitle(values.title ?? id);
  if (title === undefined) return { kind: ArgumentResultKind.error, text: 'Project title must be nonblank and single-line.' };

  const { prefix } = values;
  if (prefix !== undefined && (prefix === '' || prefix !== prefix.trim())) {
    return { kind: ArgumentResultKind.error, text: '--prefix must be nonblank and have no surrounding whitespace.' };
  }

  return {
    kind: ArgumentResultKind.parsed,
    values: { id, title, ...(prefix === undefined ? {} : { prefix }), json: values.json ?? false },
  };
}
