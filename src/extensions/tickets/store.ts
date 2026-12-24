import { readdirSync, readFileSync, type Dirent } from 'node:fs';
import { join } from 'node:path';
import type { ProjectContext } from '../config/index.ts';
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
    return tickets.concat(readTicketDirectory(retention.tickets.directory, true));
  }

  return tickets;
}

function readTicketDirectory(directory: string, allowMissing = false): Ticket[] {
  let entries: Dirent[];
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch (cause) {
    if (allowMissing && typeof cause === 'object' && cause !== null && 'code' in cause && cause.code === 'ENOENT') return [];

    throw cause;
  }

  const filenames = entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => entry.name)
    .sort();

  return filenames.map(filename => {
    const sourcePath = join(directory, filename);
    return parseTicket(readFileSync(sourcePath, 'utf8'), sourcePath);
  });
}
