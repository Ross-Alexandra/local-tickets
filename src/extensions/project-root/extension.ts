import { spawnSync } from 'node:child_process';
import { lstatSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { CONFIGURATION_FILENAME } from './config.ts';
import type { ProjectRootOptions } from './types.ts';

/**
 * Resolve the project from an explicit root, a config ancestor, or the current
 * Git worktree, in that order. Relative roots are interpreted from cwd.
 * @throws When a root directory cannot be accessed or discovery fails.
 */
export function resolveProjectRoot(
  { root, cwd = process.cwd() }: ProjectRootOptions = {},
): string {
  if (root !== undefined) {
    if (root.trim() === '') throw new Error('--root requires a non-empty path.');

    return withDirectoryLabel('--root', () => requireDirectory(resolve(cwd, root)));
  }

  const directory = withDirectoryLabel('Working directory', () => requireDirectory(resolve(cwd)));
  const configuredRoot = findConfiguredRoot(directory);
  if (configuredRoot !== undefined) return configuredRoot;

  const git = spawnSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: directory,
    encoding: 'utf8',
    windowsHide: true,
  });

  if (git.status === 0) {
    // Strip Git's final line ending (LF or CRLF) while preserving whitespace in the path.
    const worktreePath = git.stdout.replace(/\r?\n$/u, '');
    return withDirectoryLabel('Git worktree root', () => requireDirectory(worktreePath));
  }

  const detail = git.error?.message ?? git.stderr?.trim();
  throw new Error(
    `Cannot determine a project root from ${JSON.stringify(directory)}. `
    + `Pass --root <path> or add ${CONFIGURATION_FILENAME} at the project root.`
    + (detail ? ` Git reported: ${detail}` : ''),
  );
}

class DirectoryAccessError extends Error {
  constructor(path: string, cause: unknown) {
    super(`${JSON.stringify(path)} must point to an accessible directory.`, { cause });
    this.name = 'DirectoryAccessError';
  }
}

function withDirectoryLabel(label: string, resolveDirectory: () => string): string {
  try {
    return resolveDirectory();
  } catch (error) {
    if (error instanceof DirectoryAccessError) {
      throw new Error(`${label} ${error.message}`, { cause: error });
    }

    throw error;
  }
}

function requireDirectory(path: string): string {
  try {
    const directory = realpathSync(path);
    if (!statSync(directory).isDirectory()) throw new Error('Expected a directory.');

    return directory;
  } catch (cause) {
    throw new DirectoryAccessError(path, cause);
  }
}

function findConfiguredRoot(cwd: string): string | undefined {
  let directory = cwd;
  while (true) {
    const configPath = join(directory, CONFIGURATION_FILENAME);
    try {
      // A broken config symlink still selects this root and is reported when read.
      if (lstatSync(configPath, { throwIfNoEntry: false })) return directory;
    } catch (cause) {
      throw new Error(`Cannot inspect configuration at ${JSON.stringify(configPath)}.`, { cause });
    }

    const parent = dirname(directory);
    if (parent === directory) return undefined;

    directory = parent;
  }
}
