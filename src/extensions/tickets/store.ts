import { RetentionStrategy, type ProjectContext } from '../config/index.ts';
import { readStoredMarkdownDocuments } from '../documents/index.ts';
import { parseTicket } from './parser.ts';
import { TicketStatus, type Ticket } from './types.ts';

/**
 * Read regular Markdown files directly inside the configured tickets directory,
 * followed by any configured ticket archive. Sort each directory by filename.
 * @throws If a directory or ticket cannot be read or the retention policies are incompatible.
 */
export function loadTickets(
  { ticketsDirectory, retention }: Pick<ProjectContext, 'ticketsDirectory' | 'retention'>,
  options?: { readonly allowMissing?: boolean },
): readonly Ticket[] {
  const archiveDirectory = retention.tickets.strategy === RetentionStrategy.archive ? retention.tickets.directory : undefined;
  const tickets = Array.from(readStoredMarkdownDocuments(ticketsDirectory, archiveDirectory, options), ({ sourcePath, text, archived }) => {
    const ticket = parseTicket(text, sourcePath);
    if (!archived) return ticket;
    if (ticket.status !== TicketStatus.done && ticket.status !== TicketStatus.cancelled) {
      throw new Error(`Archived ticket ${JSON.stringify(ticket.id)} at ${JSON.stringify(sourcePath)} must be terminal. Move it to the regular ticket directory first.`);
    }

    return { ...ticket, archived: true } as const;
  });
  if (tickets.length > 0) requireTicketRetentionCompatibility(retention);

  return tickets;
}

/** Reject policies that can retain tickets while their owning projects are deleted. */
export function requireTicketRetentionCompatibility(retention: ProjectContext['retention']): void {
  if (retention.projects.strategy === RetentionStrategy.delete && retention.tickets.strategy !== RetentionStrategy.delete) {
    throw new Error('Project delete retention requires ticket delete retention while tickets exist. Change the policies or explicitly purge the tickets.');
  }
}
