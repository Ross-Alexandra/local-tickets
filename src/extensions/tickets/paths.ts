import { lstatSync, mkdirSync, readdirSync, readlinkSync, realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { RetentionStrategy, type ProjectContext } from '../config/index.ts';
import { isPortableDirectoryName } from '../documents/index.ts';
import type { Ticket } from './types.ts';

/** A regular or archived ticket root with the workspace layout applied. */
export interface TicketStorage {
  readonly directory: string;
  readonly archived: boolean;
  readonly groupTicketsByProject: boolean;
}

/** Resolve the storage used for newly created tickets. */
export function regularTicketStorage(context: ProjectContext): TicketStorage {
  return { directory: context.ticketsDirectory, archived: false, groupTicketsByProject: context.groupTicketsByProject };
}

/** Resolve the storage used for archived tickets. Throws if ticket archival is disabled. */
export function archivedTicketStorage(context: ProjectContext): TicketStorage {
  const policy = context.retention.tickets;
  if (policy.strategy !== RetentionStrategy.archive) throw new Error('Expected ticket archive storage.');

  return { directory: policy.directory, archived: true, groupTicketsByProject: context.groupTicketsByProject };
}

/** Choose the destination for a validated ticket filename without creating directories. */
export function ticketPathForLayout(storage: TicketStorage, projectId: string, filename: string): string {
  if (!storage.groupTicketsByProject) return join(storage.directory, filename);

  requireProjectDirectoryName(projectId);
  return join(storage.directory, projectId, filename);
}

/** Reject project IDs that cannot safely name a ticket directory. */
export function requireProjectDirectoryName(projectId: string): void {
  if (!isPortableDirectoryName(projectId)) {
    throw new Error(`Project ID ${JSON.stringify(projectId)} cannot be used as a ticket directory name.`);
  }
}

/** Reject links and non-directories. An archive or a root being initialized may be absent. */
export function hasTicketsDirectory(path: string, allowMissing = false): boolean {
  const entry = lstatSync(path, { throwIfNoEntry: !allowMissing });
  if (!entry) return false;
  if (entry.isSymbolicLink()) {
    throw new Error(
      `Ticket directory ${JSON.stringify(path)} must be inside the workspace and cannot be a symlink to ${JSON.stringify(readlinkSync(path))}.`,
    );
  }
  if (!entry.isDirectory()) throw new Error(`Expected a ticket directory at ${JSON.stringify(path)}.`);

  return true;
}

/** Check a project directory without creating it. Return false only for a missing child. */
export function checkProjectTicketDirectory(root: string, path: string): boolean {
  hasTicketsDirectory(root);
  if (dirname(path) !== root) throw new Error(`Expected a direct child of ${JSON.stringify(root)}.`);
  if (!hasTicketsDirectory(path, true)) return false;

  if (dirname(realpathSync(path)) !== realpathSync(root) || !readdirSync(root).includes(basename(path))) {
    throw new Error(`Expected an exact project directory match at ${JSON.stringify(path)}.`);
  }

  return true;
}

/** Create one child under the tickets root, rejecting links, occupied paths and case aliases. */
export function ensureProjectTicketDirectory(root: string, path: string): void {
  if (checkProjectTicketDirectory(root, path)) return;

  try {
    mkdirSync(path);
  } catch (cause) {
    // Another writer may have created the directory. Check the winning entry below.
    if (!(cause instanceof Error && 'code' in cause && cause.code === 'EEXIST')) throw cause;
  }

  if (!checkProjectTicketDirectory(root, path)) throw new Error(`Missing ticket directory at ${JSON.stringify(path)}.`);
}

/** Reject misplaced nested tickets without inferring ownership from their path. */
export function requireMatchingProject(ticket: Ticket, projectId: string): void {
  if (ticket.project !== projectId) {
    throw new Error(
      `Ticket at ${JSON.stringify(ticket.sourcePath)} belongs to project ${JSON.stringify(ticket.project)}`
      + ` but its directory requires project ${JSON.stringify(projectId)}.`,
    );
  }
}
