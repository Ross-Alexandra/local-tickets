import { lstatSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep, win32 } from 'node:path';
import { PathValidationError } from './path-errors.ts';

/**
 * Resolve a configured workspace directory, enforcing the project root boundary.
 * @throws {PathValidationError} When the path violates a workspace rule.
 */
export function resolveWorkspaceDirectory(root: string, value: unknown): string {
  const name = requireRelativePath(value);
  const path = resolve(root, name);

  // Check the original segments because resolve() folds away "..".
  const pathSegments = name.split(sep === '\\' ? /[\\/]/u : '/');
  const isDirectChild = path !== root && dirname(path) === root;
  if (pathSegments.includes('..') || !isDirectChild) {
    throw new PathValidationError('workspace-not-direct-child');
  }

  const directory = resolveDirectory(path);
  if (!isBelow(root, directory)) {
    throw new PathValidationError('workspace-outside-root');
  }

  return directory;
}

/**
 * Resolve an archive within the workspace, rejecting overlap with active entity directories.
 * @throws {PathValidationError} When the path violates an archive rule.
 */
export function resolveArchiveDirectory(
  workspace: string,
  value: unknown,
  activeDirectories: readonly string[],
): string {
  const name = requireRelativePath(value);
  const path = resolve(workspace, name);
  if (!isBelow(workspace, path)) {
    throw new PathValidationError('archive-outside-workspace');
  }

  const directory = resolveDirectory(path);
  if (!isBelow(workspace, directory)) {
    throw new PathValidationError('archive-outside-workspace');
  }

  // Check both the configured paths and their targets because symlinks can hide an overlap.
  if (activeDirectories.some(active => overlaps(active, path)
    || overlaps(resolveDirectory(active), directory))) {
    throw new PathValidationError('archive-overlaps-active-directory');
  }

  return directory;
}

function requireRelativePath(value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '' || value.includes('\0')) {
    throw new PathValidationError('invalid-relative-path');
  }

  // Windows parsing recognizes both slash styles and drive-relative roots like "C:".
  if (win32.parse(value).root !== '') {
    throw new PathValidationError('invalid-relative-path');
  }

  return value;
}

// Resolve the nearest existing ancestor so paths can be validated before creation.
function resolveDirectory(path: string): string {
  if (lstatSync(path, { throwIfNoEntry: false })) {
    const directory = realpathSync(path);
    if (!statSync(directory).isDirectory()) {
      throw new Error(`${JSON.stringify(path)} must resolve to a directory.`);
    }

    return directory;
  }

  return join(resolveDirectory(dirname(path)), basename(path));
}

function isBelow(parent: string, path: string): boolean {
  const child = relative(parent, path);
  return child !== '' && child !== '..' && !child.startsWith(`..${sep}`) && !isAbsolute(child);
}

/** Check whether either resolved directory contains or equals the other. */
export function overlaps(first: string, second: string): boolean {
  return relative(first, second) === '' || isBelow(first, second) || isBelow(second, first);
}
