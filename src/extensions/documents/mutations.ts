import { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, unlinkSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { writeDocumentFile } from './atomic-write.ts';
import type { DocumentWriteOptions } from './types.ts';

/**
 * Resolve a document's parent for writing and require it to be inside the workspace.
 * @throws If the parent does not exist or resolves outside the workspace.
 */
export function resolveDocumentDestination(workspace: string, sourcePath: string): string {
  const directory = realpathSync(dirname(sourcePath));
  const child = relative(workspace, directory);
  if (child === '' || child === '..' || child.startsWith(`..${sep}`) || isAbsolute(child)) {
    throw new DocumentPathError('outside-workspace', directory);
  }

  return join(directory, basename(sourcePath));
}

/**
 * Read a document from its stored path and retain its permission bits for replacement.
 * @throws If the destination escapes the workspace or is not a readable regular file.
 */
export function readDocumentForUpdate(workspace: string, sourcePath: string) {
  const { destination, replacementMode } = resolveStoredDocument(workspace, sourcePath);
  return { destination, text: readFileSync(destination, 'utf8'), replacementMode };
}

/** A document path that cannot be used for the requested operation. */
export class DocumentPathError extends Error {
  constructor(readonly reason: 'outside-workspace' | 'not-regular-file', readonly path: string) {
    super(formatPathFailure(reason, path, 'Document'));
    this.name = 'DocumentPathError';
  }

  /** Add the caller's resource name to the path diagnostic. */
  withResource(resource: string): Error {
    return new Error(formatPathFailure(this.reason, this.path, resource), { cause: this });
  }
}

/** A failure to write a validated document to its destination. */
export class DocumentWriteError extends Error {
  constructor(readonly destination: string, cause: unknown) {
    super(formatWriteFailure(destination, 'document', cause), { cause });
    this.name = 'DocumentWriteError';
  }

  /** Add the caller's resource name to the write diagnostic. */
  withResource(resource: string): Error {
    return new Error(formatWriteFailure(this.destination, resource.toLowerCase(), this.cause), { cause: this });
  }
}

/**
 * Commit a validated document.
 * @throws {DocumentWriteError} If the document cannot be staged or committed.
 */
export function commitDocument(destination: string, document: string, options?: DocumentWriteOptions): void {
  try {
    writeDocumentFile(destination, document, options);
  } catch (cause) {
    throw new DocumentWriteError(destination, cause);
  }
}

/** Check that an archive destination is free, including paths the store does not index. */
export function assertArchiveDestinationAvailable(destination: string): void {
  if (lstatSync(destination, { throwIfNoEntry: false })) {
    throw new Error(`Archive destination ${JSON.stringify(destination)} is already occupied.`);
  }
}

/** Move a stored document into a validated archive on the same filesystem. */
export function archiveDocument(workspace: string, sourcePath: string, archiveDirectory: string): void {
  const { destination: source } = resolveStoredDocument(workspace, sourcePath);
  const archivePath = join(archiveDirectory, basename(source));
  assertArchiveDestinationAvailable(archivePath);
  mkdirSync(archiveDirectory, { recursive: true });
  const destination = resolveDocumentDestination(workspace, archivePath);
  assertArchiveDestinationAvailable(destination);
  renameSync(source, destination);
}

/** Remove a regular stored document from within the workspace. */
export function deleteDocument(workspace: string, sourcePath: string): void {
  const { destination } = resolveStoredDocument(workspace, sourcePath);
  unlinkSync(destination);
}

function resolveStoredDocument(workspace: string, sourcePath: string) {
  const destination = resolveDocumentDestination(workspace, sourcePath);
  const stat = lstatSync(destination);
  if (!stat.isFile()) throw new DocumentPathError('not-regular-file', sourcePath);

  return { destination, replacementMode: stat.mode & 0o777 };
}

function formatPathFailure(reason: DocumentPathError['reason'], path: string, resource: string): string {
  if (reason === 'outside-workspace') {
    return `${resource} directory ${JSON.stringify(path)} must be inside the workspace.`;
  }

  return `Expected a regular ${resource.toLowerCase()} file at ${JSON.stringify(path)}.`;
}

function formatWriteFailure(destination: string, resource: string, cause: unknown): string {
  const detail = cause instanceof Error ? cause.message : String(cause);
  return `Could not write ${resource} at ${JSON.stringify(destination)}. ${detail}`;
}
