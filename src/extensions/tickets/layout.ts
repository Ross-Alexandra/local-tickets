import { lstatSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { ProjectContext } from '../config/index.ts';
import { moveDocument, readDocumentForUpdate } from '../documents/index.ts';
import { parseTicket } from './parser.ts';
import { checkProjectTicketDirectory, ensureProjectTicketDirectory, hasTicketsDirectory, ticketPathForLayout } from './paths.ts';
import type { Ticket } from './types.ts';

/** A ticket whose stored parent differs from the configured layout. */
export interface TicketMove {
  readonly id: string;
  readonly project: string;
  readonly sourcePath: string;
  readonly destination: string;
}

/**
 * Preflight moves in ID order, ignoring paths that successful retention will vacate.
 * @throws If paths are unsafe or two tickets would share a destination.
 */
export function planTicketMoves(
  context: ProjectContext, tickets: Iterable<Ticket>, departing: ReadonlySet<string> = new Set(),
): readonly TicketMove[] {
  const moves: TicketMove[] = [];
  const occupants = new Map<string, string>();
  for (const { id, project, sourcePath, archived } of tickets) {
    if (archived || departing.has(sourcePath)) continue;

    occupants.set(sourcePath, id);
    const destination = ticketPathForLayout(context, project, basename(sourcePath));
    if (destination !== sourcePath) moves.push({ id, project, sourcePath, destination });
  }

  moves.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  if (moves.length === 0) return moves;

  const root = context.ticketsDirectory;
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
      if (!alias && !departing.has(parent)) checkProjectTicketDirectory(root, parent);
      folders.set(dirname(key), parent);
    }

    if (departing.has(parent) || departing.has(destination)) continue;
    if (lstatSync(destination, { throwIfNoEntry: false })) {
      const owner = occupants.get(destination);
      const detail = owner ? ` by ticket ${JSON.stringify(owner)}` : '';
      throw new Error(`Cannot move ticket ${JSON.stringify(id)}. Destination ${JSON.stringify(destination)} is already occupied${detail}.`);
    }
  }

  return moves;
}

/** Recheck a planned ticket and move its original document without rewriting it. */
export function applyTicketMove(context: ProjectContext, move: TicketMove): void {
  const { sourcePath, destination, id, project } = move;
  const root = context.ticketsDirectory;
  try {
    hasTicketsDirectory(root);
    if (dirname(sourcePath) !== root) checkProjectTicketDirectory(root, dirname(sourcePath));
    const { text } = readDocumentForUpdate(context.directory, sourcePath);
    const current = parseTicket(text, sourcePath);
    if (current.id !== id || current.project !== project) throw new Error('Ticket ID or owner changed. Retry cleanup.');

    if (dirname(destination) !== root) ensureProjectTicketDirectory(root, dirname(destination));
    moveDocument(context.directory, sourcePath, destination);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(
      `Could not move ticket ${JSON.stringify(id)} from ${JSON.stringify(sourcePath)} to ${JSON.stringify(destination)}. ${detail}`,
      { cause },
    );
  }
}

// Probe the existing tickets directory without creating a case-sensitivity test file.
function ignoresCase(root: string): boolean {
  const alternate = lstatSync(join(dirname(root), 'TICKETS'), { bigint: true, throwIfNoEntry: false });
  if (!alternate) return false;

  const actual = lstatSync(root, { bigint: true });
  return actual.dev === alternate.dev && actual.ino === alternate.ino;
}
