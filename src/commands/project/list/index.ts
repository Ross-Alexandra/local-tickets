import { defineCommand } from '../../command.ts';
import { formatJson } from '../../document-output.ts';
import { withWorkspace } from '../../workspace.ts';
import { formatProjectSummary, projectSummary } from '../output.ts';
import { listOptions, parseListArguments } from './arguments.ts';

/** List projects in ID order after applying the requested status filter. */
export const listCommand = defineCommand({
  description: 'List projects matching the supplied status filter',
  usage: 'project list',
  options: listOptions,
  parseArguments: parseListArguments,
  run({ status, json }, context) {
    return withWorkspace(context, ({ catalog }, io) => {
      const matches = [...catalog.byId.values()]
        .filter(project => status === undefined || project.status === status)
        .sort((first, second) => {
          if (first.id === second.id) return 0;

          return first.id < second.id ? -1 : 1;
        })
        .map(project => projectSummary(project, catalog.defaultProject?.id === project.id));

      if (json) {
        io.stdout(formatJson(matches));
      } else if (matches.length === 0) {
        io.stdout('No matching projects.\n');
      } else {
        io.stdout(matches.map(formatProjectSummary).join(''));
      }

      return 0;
    });
  },
});
