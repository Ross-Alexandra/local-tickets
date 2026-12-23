import { getReadyTickets } from '../../../extensions/tickets/index.ts';
import { ArgumentResultKind, defineCommand, reportUsageError } from '../../command.ts';
import { withWorkspace } from '../../workspace.ts';
import { formatTicketSummary, ticketSummary } from '../output.ts';
import { resolveProjectScope } from '../project-scope.ts';
import { parseNextArguments } from './arguments.ts';

/** Select the highest-priority ready ticket and report when no candidate is available. */
export const nextCommand = defineCommand({
  description: 'Show the next ready ticket in priority order',
  usage: 'ticket next [--project ID] [--json]',
  optionsHelp: `  --project ID  Filter to one project
  --json        Print the selected ticket or null as JSON`,
  parseArguments: parseNextArguments,
  run({ project, json }, context) {
    return withWorkspace(context, ({ catalog, graph }, io) => {
      const scope = resolveProjectScope(catalog, project);
      if (scope.kind === ArgumentResultKind.error) return reportUsageError(io, scope.text, 'ticket next');

      const [ticket] = getReadyTickets(graph, scope.values);
      if (ticket === undefined) {
        io.stdout(json ? 'null\n' : 'No ready tickets.\n');
        return 2;
      }

      const summary = ticketSummary(ticket, graph);
      io.stdout(json ? `${JSON.stringify(summary)}\n` : formatTicketSummary(summary));
      return 0;
    });
  },
});
