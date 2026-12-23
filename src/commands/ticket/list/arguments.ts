import { isTicketStatus, ticketStatusChoices, type TicketStatus } from '../../../extensions/tickets/index.ts';
import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import { parseCommandOptions } from '../../options.ts';

interface ListArguments {
  ready: boolean;
  blocked: boolean;
  doing: boolean;
  status: TicketStatus | undefined;
  project: string | undefined;
  json: boolean;
}

/** Parse ticket list filters and the output format. */
export function parseListArguments(args: string[]): ParsedArguments<ListArguments> {
  const result = parseCommandOptions(args, {
    ready: { type: 'boolean' },
    blocked: { type: 'boolean' },
    doing: { type: 'boolean' },
    status: { type: 'string' },
    project: { type: 'string' },
    json: { type: 'boolean' },
  });

  if (result.kind === ArgumentResultKind.error) return result;

  const { positionals, values } = result.values;
  if (positionals.length !== 0) return { kind: ArgumentResultKind.error, text: 'ticket list takes no positional arguments.' };

  const { status, project } = values;
  if (status !== undefined && !isTicketStatus(status)) {
    return { kind: ArgumentResultKind.error, text: `--status must be ${ticketStatusChoices}.` };
  }
  if (project?.trim() === '') return { kind: ArgumentResultKind.error, text: '--project requires a nonblank project ID.' };

  return {
    kind: ArgumentResultKind.parsed,
    values: {
      ready: values.ready ?? false,
      blocked: values.blocked ?? false,
      doing: values.doing ?? false,
      status,
      project,
      json: values.json ?? false,
    },
  };
}
