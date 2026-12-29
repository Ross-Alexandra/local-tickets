import { basename, dirname } from 'node:path';
import type { ProjectContext } from '../config/index.ts';
import {
  commitDocument, DocumentPathError, DocumentWriteError, markdownFilename, readDocumentForUpdate, replaceDocumentTitleHeading,
  resolveDocumentDestination,
} from '../documents/index.ts';
import { loadProjectCatalog, resolveTicketCreationProject } from '../projects/index.ts';
import { TICKET_TRANSITION_SOURCES } from './config.ts';
import { buildTicketGraph } from './graph.ts';
import { allocateTicketId } from './identifiers.ts';
import { parseTicket, parseTicketWithMetadata } from './parser.ts';
import {
  archivedTicketStorage, ensureProjectTicketDirectory, regularTicketStorage, requireMatchingProject, ticketPathForLayout,
} from './paths.ts';
import { serializeTicket } from './serializer.ts';
import { loadTickets, requireTerminalArchivedTicket, requireTicketRetentionCompatibility } from './store.ts';
import { TicketStatus, type NewTicket, type Ticket, type TicketChanges, type TicketGraph, type TicketMutation } from './types.ts';

/**
 * Allocate an ID, validate the proposed workspace, and atomically create a ticket.
 * @throws If project selection, allocation, graph validation, or writing fails.
 */
export function createTicket(context: ProjectContext, contents: NewTicket): TicketMutation {
  const catalog = loadProjectCatalog(context);
  const project = resolveTicketCreationProject(catalog, contents.project);
  const tickets = loadTickets(context, catalog);
  requireTicketRetentionCompatibility(context.retention);
  const id = allocateTicketId(buildTicketGraph(tickets, catalog), project, contents.id);
  const filename = markdownFilename(id);
  if (filename === undefined) throw new Error(`Ticket ID ${JSON.stringify(id)} cannot be used as a ticket filename.`);

  const storage = regularTicketStorage(context);
  const sourcePath = ticketPathForLayout(storage, project.id, filename);
  const document = serializeTicket({ ...contents, id, project: project.id });
  const ticket = parseTicket(document, sourcePath);
  const graph = buildTicketGraph([...tickets, ticket], catalog);

  withTicketFileContext(() => {
    if (storage.groupTicketsByProject) ensureProjectTicketDirectory(storage.directory, dirname(sourcePath));

    const destination = resolveDocumentDestination(context.directory, sourcePath);
    commitDocument(destination, document);
  });

  return { ticket, graph };
}

/**
 * Update the ticket at its stored path after validating the proposed workspace.
 * @throws If the ticket is missing or the proposed document, graph, or write fails.
 */
export function updateTicket(context: ProjectContext, id: string, changes: TicketChanges): TicketMutation {
  return writeTicketUpdate(context, id, () => changes);
}

/** Update the ticket title and heading together using the current stored body. */
export function editTicketTitle(context: ProjectContext, id: string, title: string): TicketMutation {
  return writeTicketUpdate(context, id, current => ({
    title,
    body: replaceDocumentTitleHeading(current.body, title),
  }));
}

/**
 * Apply a lifecycle transition to the current ticket and validate the resulting workspace.
 * @throws If the source status is invalid or the update fails.
 */
export function transitionTicket(context: ProjectContext, id: string, status: TicketStatus): TicketMutation {
  return writeTicketUpdate(context, id, current => {
    if (current.archived && status === TicketStatus.open) {
      throw new Error(`Cannot reopen archived ticket ${JSON.stringify(id)}. Move it to the regular ticket directory first.`);
    }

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

/**
 * Reread and prepare a ticket replacement while preserving its stored path and mode.
 * The caller validates the proposed graph before committing the replacement.
 * @throws If the document cannot be read, no longer has the expected ID, or the update is invalid.
 */
export function prepareTicketUpdate(
  workspaceDirectory: string,
  existing: Ticket,
  getChanges: (current: Ticket) => TicketChanges,
) {
  const { id, sourcePath } = existing;
  const { destination, text, replacementMode } =
    withTicketFileContext(() => readDocumentForUpdate(workspaceDirectory, sourcePath));

  const { value: current, metadata } = parseTicketWithMetadata(text, sourcePath);
  if (current.id !== id) throw new Error(`Ticket ID changed at ${JSON.stringify(sourcePath)}. Retry with the current ID.`);

  const location = existing.archived ? { archived: true } as const : {};
  const document = serializeTicket({ ...current, ...getChanges({ ...current, ...location }), id }, metadata);
  const ticket = { ...parseTicket(document, sourcePath), ...location };

  return { ticket, destination, document, replacementMode };
}

function writeTicketUpdate(
  context: ProjectContext,
  id: string,
  getChanges: (current: Ticket, currentGraph: TicketGraph) => TicketChanges,
): TicketMutation {
  const catalog = loadProjectCatalog(context);
  const tickets = loadTickets(context, catalog);
  const currentGraph = buildTicketGraph(tickets, catalog);
  const existing = currentGraph.byId.get(id);
  if (existing === undefined) throw new Error(`Unknown ticket ${JSON.stringify(id)}.`);

  const { ticket, destination, document, replacementMode } =
    prepareTicketUpdate(context.directory, existing, current => getChanges(current, currentGraph));

  if (existing.archived) requireTerminalArchivedTicket(ticket);
  const storage = existing.archived ? archivedTicketStorage(context) : regularTicketStorage(context);
  const parent = dirname(existing.sourcePath);
  if (parent !== storage.directory) requireMatchingProject(ticket, basename(parent));

  const graph = buildTicketGraph(tickets.map(candidate => candidate.id === id ? ticket : candidate), catalog);

  withTicketFileContext(() => commitDocument(destination, document, { replacementMode }));

  return { ticket, graph };
}

function withTicketFileContext<T>(operation: () => T): T {
  try {
    return operation();
  } catch (cause) {
    if (!(cause instanceof DocumentPathError || cause instanceof DocumentWriteError)) throw cause;

    throw cause.withResource('Ticket');
  }
}
