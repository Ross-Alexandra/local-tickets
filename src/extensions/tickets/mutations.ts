import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import type { ProjectContext } from '../config/index.ts';
import { writeDocumentFile, type DocumentWriteOptions } from '../documents/index.ts';
import { loadProjectCatalog, resolveTicketCreationProject } from '../projects/index.ts';
import { TICKET_TRANSITION_SOURCES } from './config.ts';
import { buildTicketGraph } from './graph.ts';
import { allocateTicketId, ticketFilename } from './identifiers.ts';
import { parseTicket, parseTicketWithMetadata } from './parser.ts';
import { serializeTicket } from './serializer.ts';
import { loadTickets } from './store.ts';
import type { NewTicket, Ticket, TicketChanges, TicketGraph, TicketMutation, TicketStatus } from './types.ts';

/**
 * Allocate an ID, validate the proposed workspace, and atomically create a ticket.
 * @throws If project selection, allocation, graph validation, or writing fails.
 */
export function createTicket(context: ProjectContext, contents: NewTicket): TicketMutation {
  const catalog = loadProjectCatalog(context);
  const project = resolveTicketCreationProject(catalog, contents.project);
  const tickets = loadTickets(context);
  const id = allocateTicketId(buildTicketGraph(tickets, catalog), project, contents.id);
  const filename = ticketFilename(id);
  const sourcePath = join(context.ticketsDirectory, filename);
  const destination = resolveTicketDestination(context, sourcePath);
  const document = serializeTicket({ ...contents, id, project: project.id });
  const ticket = parseTicket(document, sourcePath);
  const graph = buildTicketGraph([...tickets, ticket], catalog);

  writeTicketFile(destination, document);

  return { ticket, graph };
}

/**
 * Update the ticket at its stored path after validating the proposed workspace.
 * @throws If the ticket is missing or the proposed document, graph, or write fails.
 */
export function updateTicket(context: ProjectContext, id: string, changes: TicketChanges): TicketMutation {
  return writeTicketUpdate(context, id, () => changes);
}

/**
 * Apply a lifecycle transition to the current ticket and validate the resulting workspace.
 * @throws If the source status is invalid or the update fails.
 */
export function transitionTicket(context: ProjectContext, id: string, status: TicketStatus): TicketMutation {
  return writeTicketUpdate(context, id, current => {
    const allowed: readonly TicketStatus[] = TICKET_TRANSITION_SOURCES[status];
    if (!allowed.includes(current.status)) {
      const sources = new Intl.ListFormat('en', { type: 'disjunction' }).format(allowed);
      throw new Error(`Cannot change ticket ${JSON.stringify(id)} from ${current.status} to ${status}. Expected ${sources}.`);
    }

    return { status };
  });
}

/**
 * Add a prerequisite to a ticket and validate the full workspace before writing.
 * @throws If the dependency is invalid or the update fails.
 */
export function addTicketDependency(context: ProjectContext, id: string, dependency: string): TicketMutation {
  return writeTicketUpdate(context, id, current => ({ blockedBy: [...current.blockedBy, dependency] }));
}

/**
 * Remove a prerequisite from a ticket and validate the full workspace before writing.
 * @throws If the dependency ticket or edge is missing, or the update fails.
 */
export function removeTicketDependency(context: ProjectContext, id: string, dependency: string): TicketMutation {
  return writeTicketUpdate(context, id, (current, graph) => {
    if (!graph.byId.has(dependency)) throw new Error(`Unknown ticket ${JSON.stringify(dependency)}.`);
    if (!current.blockedBy.includes(dependency)) {
      throw new Error(`Ticket ${JSON.stringify(id)} does not depend on ${JSON.stringify(dependency)}.`);
    }

    return { blockedBy: current.blockedBy.filter(blocker => blocker !== dependency) };
  });
}

function writeTicketUpdate(
  context: ProjectContext,
  id: string,
  getChanges: (current: Ticket, currentGraph: TicketGraph) => TicketChanges,
): TicketMutation {
  const catalog = loadProjectCatalog(context);
  const tickets = loadTickets(context);
  const currentGraph = buildTicketGraph(tickets, catalog);
  const existing = currentGraph.byId.get(id);
  if (existing === undefined) throw new Error(`Unknown ticket ${JSON.stringify(id)}.`);

  const { sourcePath } = existing;
  const destination = resolveTicketDestination(context, sourcePath);
  const stat = lstatSync(destination);
  if (!stat.isFile()) throw new Error(`Expected a regular ticket file at ${JSON.stringify(sourcePath)}.`);

  const original = readFileSync(destination, 'utf8');
  const { ticket: current, metadata } = parseTicketWithMetadata(original, sourcePath);
  if (current.id !== id) throw new Error(`Ticket ID changed at ${JSON.stringify(sourcePath)}. Retry with the current ID.`);

  const document = serializeTicket({ ...current, ...getChanges(current, currentGraph), id }, metadata);
  const ticket = parseTicket(document, sourcePath);
  const graph = buildTicketGraph(tickets.map(candidate => candidate.id === id ? ticket : candidate), catalog);

  writeTicketFile(destination, document, { replacementMode: stat.mode & 0o777 });

  return { ticket, graph };
}

function resolveTicketDestination(context: ProjectContext, sourcePath: string): string {
  const directory = realpathSync(dirname(sourcePath));
  const child = relative(context.directory, directory);
  if (child === '' || child === '..' || child.startsWith(`..${sep}`) || isAbsolute(child)) {
    throw new Error(`Ticket directory ${JSON.stringify(directory)} must be inside the workspace.`);
  }

  return join(directory, basename(sourcePath));
}

function writeTicketFile(destination: string, document: string, options?: DocumentWriteOptions): void {
  try {
    writeDocumentFile(destination, document, options);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`Could not write ticket at ${JSON.stringify(destination)}. ${detail}`, { cause });
  }
}
