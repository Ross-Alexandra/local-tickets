import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import { parseCommandOptions } from '../../options.ts';

/** Parse the optional project scope and output format for ticket selection. */
export function parseNextArguments(args: string[]): ParsedArguments<{ project: string | undefined; json: boolean }> {
  const result = parseCommandOptions(args, { project: { type: 'string' }, json: { type: 'boolean' } });
  if (result.kind === ArgumentResultKind.error) return result;

  const { positionals, values } = result.values;
  if (positionals.length !== 0) return { kind: ArgumentResultKind.error, text: 'ticket next takes no positional arguments.' };

  const { project } = values;
  if (project?.trim() === '') return { kind: ArgumentResultKind.error, text: '--project requires a nonblank project ID.' };

  return { kind: ArgumentResultKind.parsed, values: { project, json: values.json ?? false } };
}
