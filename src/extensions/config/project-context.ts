import { lstatSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIGURATION_FILENAME, resolveProjectRoot, type ProjectRootOptions } from '../project-root/index.ts';
import {
  DEFAULT_ARCHIVE_DIRECTORY, DEFAULT_GROUP_TICKETS_BY_PROJECT, DEFAULT_RETENTION_STRATEGIES, DEFAULT_WORKSPACE_DIRECTORY, SCHEMA_VERSION,
} from './config.ts';
import { PathValidationError } from './path-errors.ts';
import { overlaps, resolveArchiveDirectory, resolveWorkspaceDirectory } from './paths.ts';
import { isRetentionStrategy, RetentionStrategy, type ProjectContext, type RetentionPolicy } from './types.ts';

/**
 * Discover a project and validate its configuration without reading entity
 * documents. By default, discovery starts at the process working directory.
 * Supply cwd to change the starting directory or root to select a project
 * explicitly. The fallback directory applies only when configuration is absent.
 * @throws If discovery fails or the configuration cannot be read or validated.
 */
export function loadProjectContext(options?: ProjectRootOptions, fallbackDirectory = DEFAULT_WORKSPACE_DIRECTORY): ProjectContext {
  const root = resolveProjectRoot(options);
  const file = join(root, CONFIGURATION_FILENAME);

  try {
    const config = readConfiguration(file, fallbackDirectory);
    if (config.schemaVersion !== SCHEMA_VERSION) {
      throw new Error(`schemaVersion must be ${SCHEMA_VERSION}.`);
    }

    const { groupTicketsByProject = DEFAULT_GROUP_TICKETS_BY_PROJECT } = config;
    if (typeof groupTicketsByProject !== 'boolean') throw new Error('groupTicketsByProject must be a boolean.');

    const directory = withPathField('directory', () => resolveWorkspaceDirectory(root, config.directory));
    const ticketsDirectory = join(directory, 'tickets');
    const projectsDirectory = join(directory, 'projects');
    const activeDirectories = [ticketsDirectory, projectsDirectory];
    const retention = config.retention === undefined ? {} : config.retention;
    if (!isConfigurationObject(retention)) throw new Error('retention must be an object.');

    const tickets = parseRetention(retention.tickets, 'tickets', directory, activeDirectories);
    const projects = parseRetention(retention.projects, 'projects', directory, activeDirectories);
    if (tickets.strategy === RetentionStrategy.archive && projects.strategy === RetentionStrategy.archive
      && overlaps(tickets.directory, projects.directory)) {
      throw new Error('retention.tickets.directory and retention.projects.directory must not overlap.');
    }

    return {
      root,
      directory,
      ticketsDirectory,
      groupTicketsByProject,
      projectsDirectory,
      retention: { tickets, projects },
    };
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`Invalid configuration at ${JSON.stringify(file)}. ${detail}`, { cause });
  }
}

function readConfiguration(file: string, fallbackDirectory: string): Record<string, unknown> {
  if (!lstatSync(file, { throwIfNoEntry: false })) {
    return { schemaVersion: SCHEMA_VERSION, directory: fallbackDirectory };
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
  const configuredPolicy = policy === undefined ? { strategy: DEFAULT_RETENTION_STRATEGIES[entity] } : policy;
  const field = `retention.${entity}`;
  if (!isConfigurationObject(configuredPolicy)) throw new Error(`${field} must be an object.`);

  const { strategy } = configuredPolicy;
  if (!isRetentionStrategy(strategy)) {
    const choices = new Intl.ListFormat('en', { type: 'disjunction' }).format(Object.values(RetentionStrategy));
    throw new Error(`${field}.strategy must be ${choices}.`);
  }

  if (strategy !== RetentionStrategy.archive) {
    if (Object.hasOwn(configuredPolicy, 'directory')) {
      throw new Error(`${field}.directory is only allowed for the archive strategy.`);
    }

    return { strategy };
  }

  const archivePath = configuredPolicy.directory === undefined
    ? join(DEFAULT_ARCHIVE_DIRECTORY, entity)
    : configuredPolicy.directory;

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
