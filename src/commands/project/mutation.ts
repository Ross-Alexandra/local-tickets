import type { ProjectContext } from '../../extensions/config/index.ts';
import type { ProjectMutation } from '../../extensions/projects/index.ts';
import type { PendingRetention } from '../../extensions/workspace/index.ts';
import type { CommandContext } from '../command.ts';
import { formatJson } from '../document-output.ts';
import { reportRetention } from '../retention-output.ts';
import { runWorkspaceMutation } from '../workspace.ts';
import { formatProjectSummary, projectSummary } from './output.ts';

/** Run a project write and report the committed resource. */
export function runProjectMutation(
  context: CommandContext,
  json: boolean,
  mutate: (context: ProjectContext) => ProjectMutation & { retention?: PendingRetention },
): number {
  return runWorkspaceMutation(context, mutate, ({ project, catalog, retention }, io) => {
    const summary = projectSummary(project, catalog.defaultProject?.id === project.id);
    io.stdout(json ? formatJson(summary) : formatProjectSummary(summary));

    reportRetention(io, retention, json);
    return 0;
  });
}
