import { lstatSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIGURATION_FILENAME, resolveProjectRoot, type ProjectRootOptions } from '../project-root/index.ts';
import { DEFAULT_ARCHIVE_DIRECTORY, DEFAULT_WORKSPACE_DIRECTORY, SCHEMA_VERSION } from './config.ts';
import { PathValidationError } from './path-errors.ts';
import { resolveArchiveDirectory, resolveWorkspaceDirectory } from './paths.ts';
import type { ProjectContext, RetentionPolicy } from './types.ts';

/**
 * Discover a project and validate its configuration without reading entity
 * documents. By default, discovery starts at the process working directory.
 * Supply cwd to change the starting directory or root to select a project
 * explicitly.
 * @throws If discovery fails or the configuration cannot be read or validated.
 */
export function loadProjectContext(options?: ProjectRootOptions): ProjectContext {
  const root = resolveProjectRoot(options);
  const file = join(root, CONFIGURATION_FILENAME);

  try {
    const config = readConfiguration(file);
    if (config.schemaVersion !== SCHEMA_VERSION) {
      throw new Error(`schemaVersion must be ${SCHEMA_VERSION}.`);
    }

    const directory = withPathField('directory', () => resolveWorkspaceDirectory(root, config.directory));
    const ticketsDirectory = join(directory, 'tickets');
    const projectsDirectory = join(directory, 'projects');
    const activeDirectories = [ticketsDirectory, projectsDirectory];
    const retention = config.retention === undefined ? {} : config.retention;
    if (!isConfigurationObject(retention)) throw new Error('retention must be an object.');

    return {
      root,
      directory,
      ticketsDirectory,
      projectsDirectory,
      retention: {
        tickets: parseRetention(retention.tickets, 'tickets', directory, activeDirectories),
        projects: parseRetention(retention.projects, 'projects', directory, activeDirectories),
      },
    };
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`Invalid configuration at ${JSON.stringify(file)}. ${detail}`, { cause });
  }
}

function readConfiguration(file: string): Record<string, unknown> {
  if (!lstatSync(file, { throwIfNoEntry: false })) {
    return { schemaVersion: SCHEMA_VERSION, directory: DEFAULT_WORKSPACE_DIRECTORY };
  }

  if (!statSync(file).isFile()) throw new Error('Expected a regular JSON file.');

  const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!isConfigurationObject(data)) throw new Error('Configuration must be an object.');

  return data;
}

function parseRetention(
  policy: unknown,
  entity: 'tickets' | 'projects',
  workspace: string,
  activeDirectories: readonly string[],
): RetentionPolicy {
  if (policy === undefined) return { strategy: 'preserve' };

  const field = `retention.${entity}`;
  if (!isConfigurationObject(policy)) throw new Error(`${field} must be an object.`);

  const { strategy } = policy;
  if (strategy === 'preserve' || strategy === 'delete') {
    if (Object.hasOwn(policy, 'directory')) {
      throw new Error(`${field}.directory is only allowed for the archive strategy.`);
    }

    return { strategy };
  }

  if (strategy !== 'archive') {
    throw new Error(`${field}.strategy must be preserve, archive, or delete.`);
  }

  const archivePath = policy.directory === undefined
    ? join(DEFAULT_ARCHIVE_DIRECTORY, entity)
    : policy.directory;

  const directory = withPathField(`${field}.directory`, () =>
    resolveArchiveDirectory(workspace, archivePath, activeDirectories),
  );

  return { strategy, directory };
}

function withPathField(field: string, resolvePath: () => string): string {
  try {
    return resolvePath();
  } catch (error) {
    if (error instanceof PathValidationError) throw error.withField(field);

    throw error;
  }
}

function isConfigurationObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
