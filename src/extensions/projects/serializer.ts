import { documentTitleHeading, markdownFilename, normalizeDocumentTitle, serializeDocumentMetadata } from '../documents/index.ts';
import { PROJECT_DEFAULTS, PROJECT_METADATA_MARKER } from './config.ts';
import { ProjectStatus, type NewProject } from './types.ts';

/** Serialize a new project (planned by default) with a heading, completion criteria, and space for a closing summary. */
export function serializeNewProject(
  { id, title: suppliedTitle = id, prefix = id.toUpperCase(), createdAt }: NewProject,
  status: typeof ProjectStatus.planned | typeof ProjectStatus.active = ProjectStatus.planned,
): string {
  const title = normalizeDocumentTitle(suppliedTitle);
  if (title === undefined) throw new Error('Project title must be nonblank and single-line.');
  if (prefix === '' || prefix.trim() !== prefix) {
    throw new Error('Project identifier prefix must be nonblank and have no surrounding whitespace.');
  }

  const { identifierStrategy: strategy, sequentialPadding: padding } = PROJECT_DEFAULTS;
  if (markdownFilename(`${prefix}-${'1'.padStart(padding, '0')}`) === undefined) {
    throw new Error(`Project identifier prefix ${JSON.stringify(prefix)} cannot be used in a ticket filename.`);
  }

  const metadata = { id, title, status, identifiers: { strategy, prefix, padding }, createdAt };
  const body = `\n\n${documentTitleHeading(title)}\n\nDescribe the purpose and scope.\n\n## Completion criteria\n\n- [ ] Describe what must be true when the project is complete.\n\n## Closing summary\n`;
  return serializeProject(metadata, body);
}

/** Serialize project metadata with the original Markdown body. */
export function serializeProject(metadata: Record<string, unknown>, body: string): string {
  return serializeDocumentMetadata(PROJECT_METADATA_MARKER, metadata, body);
}
