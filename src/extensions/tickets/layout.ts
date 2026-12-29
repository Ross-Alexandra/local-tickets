import { lstatSync, mkdirSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { resolveArchiveDirectory, RetentionStrategy, type ProjectContext } from '../config/index.ts';
import { moveDocument, readDocumentForUpdate } from '../documents/index.ts';
import { parseTicket } from './parser.ts';
import {
  archivedTicketStorage, checkProjectTicketDirectory, ensureProjectTicketDirectory, hasTicketsDirectory,
  regularTicketStorage, ticketPathForLayout, type TicketStorage,
} from './paths.ts';
import { requireTerminalArchivedTicket } from './store.ts';
import type { Ticket } from './types.ts';

/** A ticket move and the storage root its destination belongs to. */
export interface TicketMove {
  readonly id: string;
  readonly project: string;
  readonly sourcePath: string;
  readonly destination: string;
  readonly archived: boolean;
}

/**
 * Preflight layout moves together with incoming archives. Retention handles the incoming
 * documents, so only moves within a storage root are returned for cleanup.
 * @throws If paths are unsafe or two tickets would share a destination.
 */
export function planTicketMoves(
  context: ProjectContext, tickets: Iterable<Ticket>, departing: ReadonlySet<string> = new Set(),
): readonly TicketMove[] {
  const regular = regularTicketStorage(context);
  const archive = context.retention.tickets.strategy === RetentionStrategy.archive ? archivedTicketStorage(context) : undefined;
  const moves: TicketMove[] = [];
  const incoming: TicketMove[] = [];
  const occupants = new Map<string, string>();
  for (const ticket of tickets) {
    // The retention preview removes deleted tickets from the graph but leaves pending archives in place.
    if (departing.has(ticket.sourcePath)) {
      if (archive) incoming.push(destinationFor(ticket, archive));
      continue;
    }

    occupants.set(ticket.sourcePath, ticket.id);
    const storage = ticket.archived ? archive : regular;
    if (!storage) throw new Error('Missing storage for archived ticket.');

    const move = destinationFor(ticket, storage);
    if (move.destination !== ticket.sourcePath) moves.push(move);
  }

  moves.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  checkDestinations(regular, moves.filter(move => !move.archived), occupants, departing);
  if (archive) {
    const targets = incoming.concat(moves.filter(move => move.archived));
    checkDestinations(archive, targets, occupants);
  }

  return moves;
}

/** Recheck a planned layout move and preserve the ticket's current retention state. */
export function applyTicketMove(context: ProjectContext, move: TicketMove): void {
  const storage = move.archived ? checkedArchiveStorage(context) : regularTicketStorage(context);
  moveTicket(context, move, storage.directory, storage.directory);
}

/** Preview or archive one terminal ticket, creating archive directories only during application. */
export function archiveTicket(context: ProjectContext, ticket: Ticket, dryRun: boolean): void {
  const archive = checkedArchiveStorage(context);
  const move = destinationFor(ticket, archive);
  checkDestinations(archive, [move]);
  if (dryRun) return;

  mkdirSync(archive.directory, { recursive: true });
  moveTicket(context, move, context.ticketsDirectory, archive.directory);
}

function destinationFor(ticket: Ticket, storage: TicketStorage): TicketMove {
  const { id, project, sourcePath } = ticket;
  const destination = ticketPathForLayout(storage, project, basename(sourcePath));
  return { id, project, sourcePath, destination, archived: storage.archived };
}

function checkedArchiveStorage(context: ProjectContext): TicketStorage {
  const storage = archivedTicketStorage(context);
  const directory = resolveArchiveDirectory(context.directory, relative(context.directory, storage.directory), [
    context.ticketsDirectory, context.projectsDirectory,
  ]);
  if (directory !== storage.directory) throw new Error('Ticket archive directory changed. Retry cleanup.');

  return storage;
}

function checkDestinations(
  storage: TicketStorage, moves: readonly TicketMove[],
  occupants: ReadonlyMap<string, string> = new Map(), departing: ReadonlySet<string> = new Set(),
): void {
  if (moves.length === 0) return;

  const root = storage.directory;
  const exists = hasTicketsDirectory(root, storage.archived);
  const destinations = new Map<string, TicketMove>();
  const folders = new Map<string, string>();
  const foldCase = ignoresCase(root);
  for (const move of moves) {
    const { destination, id } = move;
    const key = foldCase ? destination.normalize().toLowerCase() : destination;
    const previous = destinations.get(key);
    if (previous) {
      throw new Error(`Tickets ${JSON.stringify(previous.id)} and ${JSON.stringify(id)} both target ${JSON.stringify(destination)}.`);
    }
    destinations.set(key, move);

    const parent = dirname(destination);
    if (parent !== root) {
      const alias = folders.get(dirname(key));
      if (alias && alias !== parent) {
        throw new Error(`Conflicting project directories ${JSON.stringify(alias)} and ${JSON.stringify(parent)}.`);
      }
      if (exists && !alias && !departing.has(parent)) checkProjectTicketDirectory(root, parent);
      folders.set(dirname(key), parent);
    }

    if (!exists || departing.has(parent) || departing.has(destination)) continue;
    if (lstatSync(destination, { throwIfNoEntry: false })) {
      const owner = occupants.get(destination);
      const detail = owner ? ` by ticket ${JSON.stringify(owner)}` : '';
      throw new Error(`Cannot move ticket ${JSON.stringify(id)}. Destination ${JSON.stringify(destination)} is already occupied${detail}.`);
    }
  }
}

function moveTicket(context: ProjectContext, move: TicketMove, sourceRoot: string, targetRoot: string): void {
  const { sourcePath, destination, id, project } = move;
  try {
    hasTicketsDirectory(sourceRoot);
    if (dirname(sourcePath) !== sourceRoot) checkProjectTicketDirectory(sourceRoot, dirname(sourcePath));
    const { text } = readDocumentForUpdate(context.directory, sourcePath);
    const current = parseTicket(text, sourcePath);
    if (current.id !== id || current.project !== project) throw new Error('Ticket ID or owner changed. Retry cleanup.');
    if (move.archived) requireTerminalArchivedTicket(current);

    hasTicketsDirectory(targetRoot);
    if (dirname(destination) !== targetRoot) ensureProjectTicketDirectory(targetRoot, dirname(destination));
    moveDocument(context.directory, sourcePath, destination);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(
      `Could not move ticket ${JSON.stringify(id)} from ${JSON.stringify(sourcePath)} to ${JSON.stringify(destination)}. ${detail}`,
      { cause },
    );
  }
}

// Probe an existing ancestor without creating files, even when the custom archive root is missing.
function ignoresCase(root: string): boolean {
  for (let path = root; dirname(path) !== path; path = dirname(path)) {
    const name = basename(path);
    const alternate = name === name.toUpperCase() ? name.toLowerCase() : name.toUpperCase();
    if (name === alternate) continue;

    const actual = lstatSync(path, { bigint: true, throwIfNoEntry: false });
    if (!actual) continue;

    const other = lstatSync(join(dirname(path), alternate), { bigint: true, throwIfNoEntry: false });
    return actual.dev === other?.dev && actual.ino === other.ino;
  }

  return false;
}
