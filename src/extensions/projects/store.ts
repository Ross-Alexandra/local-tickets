import { RetentionStrategy, type ProjectContext } from '../config/index.ts';
import { readStoredMarkdownDocuments } from '../documents/index.ts';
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
  options?: { readonly allowMissing?: boolean },
): readonly StoredProject[] {
  const archiveDirectory = retention.projects.strategy === RetentionStrategy.archive ? retention.projects.directory : undefined;
  const projects = new Map<string, StoredProject>();
  for (const { sourcePath, text, archived } of readStoredMarkdownDocuments(projectsDirectory, archiveDirectory, options)) {
    indexProjectById(projects, { ...parseProject(text, sourcePath), archived });
  }

  return [...projects.values()];
}
