import { readdirSync, readFileSync, type Dirent } from 'node:fs';
import { join } from 'node:path';
import type { ProjectContext } from '../config/index.ts';
import { buildProjectCatalog, indexProjectById } from './catalog.ts';
import { parseProject } from './parser.ts';
import type { ProjectCatalog, StoredProject } from './types.ts';

/**
 * Load the workspace's regular and archived projects as a validated catalog.
 * @throws If project loading fails or the records violate workspace project rules.
 */
export function loadProjectCatalog(context: Pick<ProjectContext, 'projectsDirectory' | 'retention'>): ProjectCatalog {
  return buildProjectCatalog(loadProjects(context));
}

/**
 * Load regular and archived projects in directory order, sorted by filename within each directory.
 * A configured archive may be absent until its first use.
 * @throws If a directory or document cannot be read, metadata is invalid, or a project ID occurs twice.
 */
export function loadProjects(
  { projectsDirectory, retention }: Pick<ProjectContext, 'projectsDirectory' | 'retention'>,
): readonly StoredProject[] {
  const directories = [{ path: projectsDirectory, archived: false }];
  if (retention.projects.strategy === 'archive') {
    directories.push({ path: retention.projects.directory, archived: true });
  }

  const projects = new Map<string, StoredProject>();
  for (const { path, archived } of directories) {
    for (const filename of listProjectFiles(path, archived)) {
      const sourcePath = join(path, filename);
      const project = parseProject(readFileSync(sourcePath, 'utf8'), sourcePath);
      indexProjectById(projects, { ...project, archived });
    }
  }

  return [...projects.values()];
}

function listProjectFiles(directory: string, allowMissing: boolean): string[] {
  let entries: Dirent[];
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch (cause) {
    if (allowMissing && typeof cause === 'object' && cause !== null && 'code' in cause && cause.code === 'ENOENT') return [];

    throw cause;
  }

  return entries.filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => entry.name)
    .sort();
}
