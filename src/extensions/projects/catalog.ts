import { ProjectStatus, type ProjectCatalog, type StoredProject } from './types.ts';

/**
 * Index parsed projects and resolve the default across regular and archived records.
 * @throws If IDs or prefixes conflict, or a default or archive location conflicts with lifecycle status.
 */
export function buildProjectCatalog(projects: readonly StoredProject[]): ProjectCatalog {
  const byId = new Map<string, StoredProject>();
  const byPrefix = new Map<string, StoredProject>();
  const nonClosedProjects: StoredProject[] = [];
  let explicitDefault: StoredProject | undefined;

  for (const project of projects) {
    indexProjectById(byId, project);

    const { prefix } = project.identifiers;
    const previous = byPrefix.get(prefix);
    if (previous) {
      throw new Error(
        `Duplicate identifiers.prefix ${JSON.stringify(prefix)} for ${describeProject(previous)} and ${describeProject(project)}.`,
      );
    }

    byPrefix.set(prefix, project);

    if (project.archived && project.status !== ProjectStatus.closed) {
      throw new Error(`Archived ${describeProject(project)} must be closed. Move it to the regular project directory to use it.`);
    }
    if (project.status === ProjectStatus.closed) {
      if (project.default) throw new Error(`Closed ${describeProject(project)} cannot be the default. Set default to false.`);

      continue;
    }

    nonClosedProjects.push(project);
    if (!project.default) continue;
    if (explicitDefault) {
      throw new Error(
        `Multiple default projects: ${describeProject(explicitDefault)} and ${describeProject(project)}. Set default to false on one.`,
      );
    }

    explicitDefault = project;
  }

  const defaultProject = nonClosedProjects.length === 1 ? nonClosedProjects[0] : explicitDefault;

  return { byId, defaultProject };
}

/**
 * Select the active project that will own a new ticket, honoring an explicit --project first.
 * @throws If the project is unknown or ineligible, or an omitted project cannot be inferred.
 */
export function resolveTicketCreationProject(catalog: ProjectCatalog, projectId?: string): StoredProject {
  const project = projectId === undefined ? catalog.defaultProject : catalog.byId.get(projectId);
  if (!project) {
    if (projectId !== undefined) throw new Error(`Unknown --project ${JSON.stringify(projectId)}.`);

    const choices = [...catalog.byId.values()]
      .filter(candidate => candidate.status !== ProjectStatus.closed)
      .map(candidate => candidate.id)
      .sort();

    if (choices.length === 0) throw new Error('No non-closed project exists. Create or reopen a project before adding a ticket.');

    throw new Error(`Specify --project. Available project IDs: ${choices.map(id => JSON.stringify(id)).join(', ')}.`);
  }

  if (project.status === ProjectStatus.planned) {
    throw new Error(`Cannot add a ticket to planned ${describeProject(project)}. Start the project first.`);
  }
  if (project.status === ProjectStatus.closed) {
    throw new Error(`Cannot add a ticket to closed ${describeProject(project)}. Reopen the project first.`);
  }

  return project;
}

/**
 * Add a project to an ID index without silently replacing a record.
 * @throws If the ID is already indexed.
 */
export function indexProjectById(byId: Map<string, StoredProject>, project: StoredProject): void {
  const previous = byId.get(project.id);
  if (previous) {
    throw new Error(
      `Duplicate project ID ${JSON.stringify(project.id)} in ${JSON.stringify(previous.sourcePath)} and ${JSON.stringify(project.sourcePath)}.`,
    );
  }

  byId.set(project.id, project);
}

function describeProject(project: StoredProject): string {
  return `project ${JSON.stringify(project.id)} at ${JSON.stringify(project.sourcePath)}`;
}
