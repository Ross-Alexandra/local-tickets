import { lstatSync, mkdirSync, readdirSync, readlinkSync, realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { ProjectContext } from '../config/index.ts';
import { isPortableDirectoryName } from '../documents/index.ts';
import type { Ticket } from './types.ts';

/** Choose the destination for a validated ticket filename without creating directories. */
export function ticketPathForLayout(
  context: Pick<ProjectContext, 'ticketsDirectory' | 'groupTicketsByProject'>,
  projectId: string,
  filename: string,
): string {
  if (!context.groupTicketsByProject) return join(context.ticketsDirectory, filename);

  requireProjectDirectoryName(projectId);
  return join(context.ticketsDirectory, projectId, filename);
}

/** Reject project IDs that cannot safely name a ticket directory. */
export function requireProjectDirectoryName(projectId: string): void {
  if (!isPortableDirectoryName(projectId)) {
    throw new Error(`Project ID ${JSON.stringify(projectId)} cannot be used as a ticket directory name.`);
  }
}

/** Reject links and non-directories. Only initialization may omit the tickets root. */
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
