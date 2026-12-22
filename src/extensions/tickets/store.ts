import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ProjectContext } from '../config/index.ts';
import { parseTicket } from './parser.ts';
import type { Ticket } from './types.ts';

/**
 * Read regular Markdown files directly inside the configured tickets directory
 * in lexicographic filename order.
 * @throws If the directory or a candidate file cannot be read or parsed.
 */
export function loadTickets({ ticketsDirectory }: Pick<ProjectContext, 'ticketsDirectory'>): readonly Ticket[] {
  const filenames = readdirSync(ticketsDirectory, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => entry.name)
    .sort();

  return filenames.map(filename => {
    const sourcePath = join(ticketsDirectory, filename);
    return parseTicket(readFileSync(sourcePath, 'utf8'), sourcePath);
  });
}
