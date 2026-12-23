import { loadWorkspace, type Workspace } from '../extensions/workspace/index.ts';
import type { CommandContext, CommandIO } from './command.ts';

/** Load a validated workspace before invoking a command, reporting loader diagnostics to stderr. */
export function withWorkspace(context: CommandContext, run: (workspace: Workspace, io: CommandIO) => number): number {
  let workspace: Workspace;
  try {
    workspace = loadWorkspace(context.root);
  } catch (error) {
    if (!(error instanceof Error)) throw error;

    context.io.stderr(`local-tickets: ${error.message}\n`);
    return 1;
  }

  return run(workspace, context.io);
}
