import { isNonblankString, normalizeDocumentTitle } from '../../extensions/documents/index.ts';
import { ArgumentResultKind, type ParsedArguments } from '../command.ts';

interface EditTitleArguments {
  entity: 'ticket' | 'project';
  id: string;
  title: string;
}

/** Validate the explicit namespace, ID and title before workspace discovery. */
export function parseEditTitleArguments({ positionals }: { positionals: string[] }): ParsedArguments<EditTitleArguments> {
  const [entity, id, value] = positionals;
  if (positionals.length !== 3 || (entity !== 'ticket' && entity !== 'project')) {
    return { kind: ArgumentResultKind.error, text: 'Expected edit-title <ticket|project> <id> <title>.' };
  }
  if (!isNonblankString(id)) {
    return { kind: ArgumentResultKind.error, text: `edit-title requires a nonblank ${entity} ID.` };
  }

  const title = normalizeDocumentTitle(value);
  if (title === undefined) {
    return { kind: ArgumentResultKind.error, text: 'edit-title requires a nonblank, single-line title.' };
  }

  return { kind: ArgumentResultKind.parsed, values: { entity, id, title } };
}
