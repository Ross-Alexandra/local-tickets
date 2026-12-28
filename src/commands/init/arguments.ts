import { normalizeDocumentTitle } from '../../extensions/documents/index.ts';
import { DEFAULT_PROJECT, REPLACEABLE_FILES, WORKSPACE_MANIFEST, type InitializationOptions } from '../../extensions/initialization/index.ts';
import { ArgumentResultKind, type ParsedArguments } from '../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../options.ts';

/** Non-interactive workspace setup options. */
export const initOptions = {
  directory: { type: 'string', valueName: 'PATH', help: `Workspace directory under the root (default ${WORKSPACE_MANIFEST.defaultDirectory})` },
  project: { type: 'string', valueName: 'ID', help: `Initial active project (default ${DEFAULT_PROJECT})` },
  title: { type: 'string', valueName: 'TITLE', help: 'Initial project title (defaults to its ID)' },
  prefix: { type: 'string', valueName: 'PREFIX', help: 'Ticket prefix (defaults to the uppercased project ID)' },
  embedded: { type: 'string', valueName: 'PATH', help: 'Use a checkout relative to the project root instead of PATH' },
  replace: { type: 'string', multiple: true, valueName: 'FILE', help: `Approve replacement of ${REPLACEABLE_FILES.join(', ')} (repeatable)` },
} as const satisfies CommandOptions;

/** Check initial project inputs and replacement approvals before discovery. */
export function parseInitArguments(
  { positionals, values }: CommandOptionArguments<typeof initOptions>,
): ParsedArguments<InitializationOptions> {
  if (positionals.length !== 0) return { kind: ArgumentResultKind.error, text: 'init takes no positional arguments.' };

  const { project = DEFAULT_PROJECT, prefix, title, replace = [] } = values;
  if (WORKSPACE_MANIFEST.files.initialProject.filename(project) === undefined) {
    return { kind: ArgumentResultKind.error, text: 'Invalid --project filename.' };
  }
  if (title !== undefined && normalizeDocumentTitle(title) === undefined) {
    return { kind: ArgumentResultKind.error, text: '--title must be nonblank and single-line.' };
  }
  if (prefix !== undefined && (prefix === '' || prefix.trim() !== prefix)) {
    return { kind: ArgumentResultKind.error, text: '--prefix must be nonblank and have no surrounding whitespace.' };
  }
  if (replace.some(file => !REPLACEABLE_FILES.includes(file))) {
    return { kind: ArgumentResultKind.error, text: `--replace requires one of ${REPLACEABLE_FILES.join(', ')}.` };
  }

  return { kind: ArgumentResultKind.parsed, values: { ...values, project, replace } };
}
