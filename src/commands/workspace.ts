import { loadProjectContext, type ProjectContext } from '../extensions/config/index.ts';
import { loadWorkspace, type Workspace } from '../extensions/workspace/index.ts';
import type { CommandContext, CommandIO } from './command.ts';

/** Load a validated workspace before invoking a command, reporting loader diagnostics to stderr. */
export function withWorkspace(context: CommandContext, run: (workspace: Workspace, io: CommandIO) => number): number {
  return withWorkspaceResult(context.io, () => loadWorkspace(context.root), run);
}

/** Resolve the workspace, perform a mutation, and hand its successful result to the command for output. */
export function runWorkspaceMutation<T>(
  { io, root }: CommandContext,
  mutate: (context: ProjectContext) => T,
  report: (result: T, io: CommandIO) => number,
): number {
  return withWorkspaceResult(io, () => mutate(loadProjectContext(root === undefined ? undefined : { root })), report);
}

function withWorkspaceResult<T>(io: CommandIO, load: () => T, run: (result: T, io: CommandIO) => number): number {
  let result: T;
  try {
    result = load();
  } catch (error) {
    if (!(error instanceof Error)) throw error;

    io.stderr(`local-tickets: ${error.message}\n`);
    return 1;
  }

  return run(result, io);
}
