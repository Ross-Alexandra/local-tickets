import type { ProjectContext } from '../config/index.ts';
import { readStoredMarkdownDocuments } from '../documents/index.ts';
import { parseTicket } from './parser.ts';
import type { Ticket } from './types.ts';

/**
 * Read regular Markdown files directly inside the configured tickets directory,
 * followed by any configured ticket archive. Sort each directory by filename.
 * @throws If the directory or a candidate file cannot be read or parsed.
 */
export function loadTickets(
  { ticketsDirectory, retention }: Pick<ProjectContext, 'ticketsDirectory'> & Partial<Pick<ProjectContext, 'retention'>>,
): readonly Ticket[] {
  const archiveDirectory = retention?.tickets.strategy === 'archive' ? retention.tickets.directory : undefined;
  return Array.from(readStoredMarkdownDocuments(ticketsDirectory, archiveDirectory), ({ sourcePath, text }) =>
    parseTicket(text, sourcePath),
  );
}
