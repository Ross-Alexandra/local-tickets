import { compareTicketPriority, TicketStatus, ticketStatusChoices } from '../../../extensions/tickets/index.ts';
import { ArgumentResultKind, defineCommand, reportUsageError } from '../../command.ts';
import { withWorkspace } from '../../workspace.ts';
import { formatTicketSummary, ticketSummary } from '../output.ts';
import { resolveProjectScope } from '../project-scope.ts';
import { parseListArguments } from './arguments.ts';

/** List tickets in priority order after applying all requested filters. */
export const listCommand = defineCommand({
  description: 'List tickets matching the supplied filters',
  usage: 'ticket list [options]',
  optionsHelp: `  --ready         Include only ready tickets
  --blocked       Include only blocked tickets
  --doing         Include only tickets in progress
  --status STATE  Filter by ${ticketStatusChoices}
  --project ID    Filter to one project
  --json          Print a JSON array`,
  parseArguments: parseListArguments,
  run({ ready, blocked, doing, status, project, json }, context) {
    return withWorkspace(context, ({ catalog, graph }, io) => {
      const scope = resolveProjectScope(catalog, project);
      if (scope.kind === ArgumentResultKind.error) return reportUsageError(io, scope.text, 'ticket list');

      const matches = [...graph.byId.values()]
        .filter(ticket => {
          if (!scope.values(ticket)) return false;
          if (status !== undefined && ticket.status !== status) return false;
          const isTerminal = ticket.status === TicketStatus.done || ticket.status === TicketStatus.cancelled;
          if (status === undefined && isTerminal) return false;

          const state = graph.readiness.get(ticket.id)?.state;
          if (ready && state !== 'ready') return false;
          if (blocked && state !== 'blocked') return false;
          if (doing && state !== TicketStatus.doing) return false;

          return true;
        })
        .sort(compareTicketPriority)
        .map(ticket => ticketSummary(ticket, graph));

      if (json) {
        io.stdout(`${JSON.stringify(matches)}\n`);
      } else if (matches.length === 0) {
        io.stdout('No matching tickets.\n');
      } else {
        io.stdout(matches.map(formatTicketSummary).join(''));
      }

      return 0;
    });
  },
});
