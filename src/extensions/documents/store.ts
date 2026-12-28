import { readdirSync, readFileSync, type Dirent } from 'node:fs';
import { join } from 'node:path';
import { MARKDOWN_EXTENSION } from './config.ts';
import type { DocumentSource } from './types.ts';

/**
 * Yield regular documents first and then documents from an optional archive.
 * @throws During iteration if a required directory or document is unreadable.
 */
export function* readStoredMarkdownDocuments(
  directory: string,
  archiveDirectory?: string,
  options?: { readonly allowMissing?: boolean },
): IterableIterator<DocumentSource & { readonly archived: boolean }> {
  for (const source of readMarkdownDocuments(directory, options)) yield { ...source, archived: false };

  if (archiveDirectory !== undefined) {
    for (const source of readMarkdownDocuments(archiveDirectory, { allowMissing: true })) {
      yield { ...source, archived: true };
    }
  }
}

/**
 * Yield direct, regular Markdown files as UTF-8 text in filename order.
 * Read each file as it is requested so callers can validate it before reading the next.
 * @throws During iteration if the directory or a file is unreadable. An optional directory may be absent.
 */
export function* readMarkdownDocuments(
  directory: string,
  { allowMissing = false }: { readonly allowMissing?: boolean } = {},
): IterableIterator<DocumentSource> {
  let entries: Dirent[];
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch (cause) {
    if (allowMissing && typeof cause === 'object' && cause !== null && 'code' in cause && cause.code === 'ENOENT') return;

    throw cause;
  }

  const filenames = entries.filter(entry => entry.isFile() && entry.name.endsWith(MARKDOWN_EXTENSION))
    .map(entry => entry.name)
    .sort();

  for (const filename of filenames) {
    const sourcePath = join(directory, filename);
    yield { sourcePath, text: readFileSync(sourcePath, 'utf8') };
  }
}
