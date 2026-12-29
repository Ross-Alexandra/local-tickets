import { join } from 'node:path';
import type { ProjectContext } from '../config/index.ts';
import {
  commitDocument, DocumentPathError, DocumentWriteError, markdownFilename, readDocumentForUpdate, replaceDocumentTitleHeading,
  resolveDocumentDestination,
} from '../documents/index.ts';
import {
  buildProjectCatalog, parseProject, parseProjectWithMetadata, serializeNewProject, serializeProject, serializeProjectTransition,
  type NewProject, type ProjectMutation, type ProjectTransition, type StoredProject,
} from '../projects/index.ts';
import { buildTicketGraph, loadTickets } from '../tickets/index.ts';
import { loadWorkspaceFromContext } from './store.ts';

/**
 * Validate and publish a new planned project in the regular project directory.
 * @throws If the workspace, proposed project, or destination is invalid.
 */
export function createProject(context: ProjectContext, contents: NewProject): ProjectMutation {
  const workspace = loadWorkspaceFromContext(context);
  const filename = markdownFilename(contents.id);
  if (filename === undefined) {
    throw new Error(`Project ID ${JSON.stringify(contents.id)} cannot be used as a project filename.`);
  }

  const sourcePath = join(context.projectsDirectory, filename);
  const destination = withProjectFileContext(() => resolveDocumentDestination(context.directory, sourcePath));
  const document = serializeNewProject(contents);
  const project = { ...parseProject(document, sourcePath), archived: false };
  const catalog = buildProjectCatalog([...workspace.catalog.byId.values(), project]);

  // A new project can make an existing ticket directory visible for the first time.
  buildTicketGraph(loadTickets(context, catalog), catalog);

  withProjectFileContext(() => commitDocument(destination, document));

  return { project, catalog };
}

/**
 * Apply an explicit lifecycle operation and validate the resulting catalog and ticket graph before writing.
 * @throws If the operation is refused or the workspace or write is invalid.
 */
export function transitionProject(
  context: ProjectContext,
  id: string,
  transition: ProjectTransition,
  now = new Date().toISOString(),
): ProjectMutation {
  return writeProjectUpdate(context, id, (current, metadata, projects) => {
    const document = serializeProjectTransition(current, metadata, transition, now);
    if (transition === 'close' && buildProjectCatalog(projects).defaultProject?.id === id) {
      throw new Error(`Cannot close default project ${JSON.stringify(id)}. Select another default in project metadata first.`);
    }

    return document;
  });
}

/** Update the project title and heading together using the current stored body. */
export function editProjectTitle(context: ProjectContext, id: string, title: string): ProjectMutation {
  return writeProjectUpdate(context, id, (current, metadata) => {
    const body = replaceDocumentTitleHeading(current.body, title);
    return serializeProject({ ...metadata, title }, body);
  });
}

function writeProjectUpdate(
  context: ProjectContext,
  id: string,
  serialize: (current: StoredProject, metadata: Record<string, unknown>, projects: readonly StoredProject[]) => string,
): ProjectMutation {
  const workspace = loadWorkspaceFromContext(context);
  const existing = workspace.catalog.byId.get(id);
  if (existing === undefined) throw new Error(`Unknown project ${JSON.stringify(id)}.`);

  const { sourcePath, archived } = existing;
  const { destination, text, replacementMode } =
    withProjectFileContext(() => readDocumentForUpdate(context.directory, sourcePath));
  const { value: current, metadata } = parseProjectWithMetadata(text, sourcePath);
  if (current.id !== id) throw new Error(`Project ID changed at ${JSON.stringify(sourcePath)}. Retry with the current ID.`);

  const stored = { ...current, archived };
  const currentProjects = [...workspace.catalog.byId.values()].map(candidate => candidate.id === id ? stored : candidate);
  const document = serialize(stored, metadata, currentProjects);
  const project = { ...parseProject(document, sourcePath), archived };
  const catalog = buildProjectCatalog(currentProjects.map(candidate => candidate.id === id ? project : candidate));
  buildTicketGraph([...workspace.graph.byId.values()], catalog);

  withProjectFileContext(() => commitDocument(destination, document, { replacementMode }));

  return { project, catalog };
}

function withProjectFileContext<T>(operation: () => T): T {
  try {
    return operation();
  } catch (cause) {
    if (!(cause instanceof DocumentPathError || cause instanceof DocumentWriteError)) throw cause;

    throw cause.withResource('Project');
  }
}
