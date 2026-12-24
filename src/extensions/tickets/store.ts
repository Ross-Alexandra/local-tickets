import type { ProjectContext } from '../config/index.ts';
import { readMarkdownDocuments } from '../documents/index.ts';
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
  const tickets = readTicketDirectory(ticketsDirectory);
  if (retention?.tickets.strategy === 'archive') {
    return tickets.concat(readTicketDirectory(retention.tickets.directory, { allowMissing: true }));
  }

  return tickets;
}

function readTicketDirectory(directory: string, options?: { allowMissing?: boolean }): Ticket[] {
  return Array.from(readMarkdownDocuments(directory, options), ({ sourcePath, text }) => parseTicket(text, sourcePath));
}
