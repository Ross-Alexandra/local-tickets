import { loadProjectContext } from '../config/index.ts';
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
  const context = loadProjectContext(root === undefined ? undefined : { root });
  const catalog = loadProjectCatalog(context);
  const graph = buildTicketGraph(loadTickets(context), catalog);

  return { catalog, graph };
}
