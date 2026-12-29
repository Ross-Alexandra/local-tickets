import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RetentionStrategy, type ProjectContext } from '../config/index.ts';
import { readMarkdownDocuments } from '../documents/index.ts';
import type { ProjectCatalog } from '../projects/index.ts';
import { parseTicket } from './parser.ts';
import { hasTicketsDirectory, requireMatchingProject, requireProjectDirectoryName } from './paths.ts';
import { TicketStatus, type Ticket } from './types.ts';

type TicketStoreContext = Pick<ProjectContext, 'ticketsDirectory' | 'retention'>;

/**
 * Load regular tickets then archived tickets, reading flat files before sorted project directories in each root.
 * Only initialization may omit the tickets root. The archive may always be absent.
 * @throws If a ticket is invalid, misplaced or incompatible with retention.
 */
export function loadTickets(
  { ticketsDirectory, retention }: TicketStoreContext,
  catalog: ProjectCatalog,
  options?: { readonly allowMissing?: boolean },
): readonly Ticket[] {
  const tickets = Array.from(readTicketDirectory(ticketsDirectory, catalog, options?.allowMissing ?? false));
  if (retention.tickets.strategy === RetentionStrategy.archive) {
    for (const ticket of readTicketDirectory(retention.tickets.directory, catalog, true)) {
      requireTerminalArchivedTicket(ticket);
      tickets.push({ ...ticket, archived: true });
    }
  }

  if (tickets.length > 0) requireTicketRetentionCompatibility(retention);

  return tickets;
}

/** Reject policies that can retain tickets while their owning projects are deleted. */
export function requireTicketRetentionCompatibility(retention: ProjectContext['retention']): void {
  if (retention.projects.strategy === RetentionStrategy.delete && retention.tickets.strategy !== RetentionStrategy.delete) {
    throw new Error('Project delete retention requires ticket delete retention while tickets exist. Change the policies or explicitly purge the tickets.');
  }
}

/** Reject nonterminal documents before accepting them into the ticket archive. */
export function requireTerminalArchivedTicket(ticket: Ticket): void {
  if (ticket.status !== TicketStatus.done && ticket.status !== TicketStatus.cancelled) {
    throw new Error(
      `Archived ticket ${JSON.stringify(ticket.id)} at ${JSON.stringify(ticket.sourcePath)} must be terminal.`
      + ' Move it to the regular ticket directory first.',
    );
  }
}

function* readTicketDirectory(root: string, catalog: ProjectCatalog, allowMissing: boolean): IterableIterator<Ticket> {
  if (!hasTicketsDirectory(root, allowMissing)) return;

  for (const { sourcePath, text } of readMarkdownDocuments(root)) {
    yield parseTicket(text, sourcePath);
  }

  for (const projectId of projectDirectories(root, catalog)) {
    for (const { sourcePath, text } of readMarkdownDocuments(join(root, projectId))) {
      const ticket = parseTicket(text, sourcePath);
      requireMatchingProject(ticket, projectId);
      yield ticket;
    }
  }
}

function* projectDirectories(root: string, catalog: ProjectCatalog): IterableIterator<string> {
  const entries = readdirSync(root, { withFileTypes: true });
  const names = entries.filter(entry => catalog.byId.has(entry.name) && (entry.isDirectory() || entry.isSymbolicLink()))
    .map(entry => entry.name)
    .sort();

  for (const name of names) {
    requireProjectDirectoryName(name);
    hasTicketsDirectory(join(root, name));
    yield name;
  }
}
