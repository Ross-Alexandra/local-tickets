import { loadProjectContext, type ProjectContext } from '../config/index.ts';
import { loadProjectCatalog, type ProjectCatalog } from '../projects/index.ts';
import { buildTicketGraph, loadTickets, type TicketGraph } from '../tickets/index.ts';

/** A validated project catalog and dependency graph for the workspace. */
export interface Workspace {
  readonly catalog: ProjectCatalog;
  readonly graph: TicketGraph;
}

/**
 * Discover and validate the workspace starting from the current directory, or use the explicit root.
 * @throws If workspace discovery, loading, or validation fails.
 */
export function loadWorkspace(root?: string): Workspace {
  return loadWorkspaceFromContext(loadProjectContext(root === undefined ? undefined : { root }));
}

/** Load a validated catalog and graph from resolved workspace paths. */
export function loadWorkspaceFromContext(context: ProjectContext): Workspace {
  const catalog = loadProjectCatalog(context);
  const graph = buildTicketGraph(loadTickets(context, catalog), catalog);

  return { catalog, graph };
}
