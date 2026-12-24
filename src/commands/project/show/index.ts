import { defineCommand } from '../../command.ts';
import { appendMarkdownBody, formatJson } from '../../document-output.ts';
import { withWorkspace } from '../../workspace.ts';
import { formatProjectSummary, projectSummary } from '../output.ts';
import { parseShowArguments, showOptions } from './arguments.ts';

/** Show a project's summary and original Markdown body. */
export const showCommand = defineCommand({
  description: 'Show a project by ID',
  usage: 'project show <id>',
  options: showOptions,
  parseArguments: parseShowArguments,
  run({ id, json }, context) {
    return withWorkspace(context, ({ catalog }, io) => {
      const project = catalog.byId.get(id);
      if (project === undefined) {
        io.stderr(`local-tickets: Unknown project ${JSON.stringify(id)}.\n`);
        return 1;
      }

      const summary = projectSummary(project, catalog.defaultProject?.id === id);
      io.stdout(json
        ? formatJson({ ...summary, body: project.body })
        : appendMarkdownBody(formatProjectSummary(summary), project.body));
      return 0;
    });
  },
});
