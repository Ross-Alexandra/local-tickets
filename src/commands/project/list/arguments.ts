import { ProjectStatus } from '../../../extensions/projects/index.ts';
import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

/** Options accepted by project list. */
export const listOptions = {
  planned: { type: 'boolean', help: 'Show only planned projects' },
  active: { type: 'boolean', help: 'Show only active projects (default)' },
  closed: { type: 'boolean', help: 'Show only closed projects' },
  all: { type: 'boolean', help: 'Show projects of every status' },
  json: { type: 'boolean', help: 'Print a JSON array' },
} as const satisfies CommandOptions;

/** Parse a single project list filter and the output format. */
export function parseListArguments(
  { positionals, values }: CommandOptionArguments<typeof listOptions>,
): ParsedArguments<{ status: ProjectStatus | undefined; json: boolean }> {
  if (positionals.length !== 0) return { kind: ArgumentResultKind.error, text: 'project list takes no positional arguments.' };

  const statuses = Object.values(ProjectStatus).filter(status => values[status]);
  const [status = ProjectStatus.active] = statuses;
  if (statuses.length > 1 || (values.all && statuses.length > 0)) {
    return { kind: ArgumentResultKind.error, text: 'Choose only one of --planned, --active, --closed, and --all.' };
  }

  return { kind: ArgumentResultKind.parsed, values: { status: values.all ? undefined : status, json: values.json ?? false } };
}
