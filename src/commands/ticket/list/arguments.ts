import { isTicketStatus, ticketStatusChoices, type TicketStatus } from '../../../extensions/tickets/index.ts';
import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

interface ListArguments {
  ready: boolean;
  blocked: boolean;
  doing: boolean;
  status: TicketStatus | undefined;
  project: string | undefined;
  json: boolean;
}

/** Options accepted by ticket list. */
export const listOptions = {
  ready: { type: 'boolean', help: 'Include only ready tickets' },
  blocked: { type: 'boolean', help: 'Include only blocked tickets' },
  doing: { type: 'boolean', help: 'Include only tickets in progress' },
  status: { type: 'string', valueName: 'STATE', help: `Filter by ${ticketStatusChoices}` },
  project: { type: 'string', valueName: 'ID', help: 'Filter to one project' },
  json: { type: 'boolean', help: 'Print a JSON array' },
} as const satisfies CommandOptions;

/** Parse ticket list filters and the output format. */
export function parseListArguments(
  { positionals, values }: CommandOptionArguments<typeof listOptions>,
): ParsedArguments<ListArguments> {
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
