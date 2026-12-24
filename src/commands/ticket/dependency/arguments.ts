import { ArgumentResultKind, type ParsedArguments } from '../../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../../options.ts';

const jsonOption = { type: 'boolean', help: 'Print the updated ticket as JSON' } as const;

/** Options for adding a prerequisite to a ticket. */
export const blockOptions = {
  on: { type: 'string', valueName: 'DEPENDENCY', help: 'Ticket that <id> will depend on (required)' },
  json: jsonOption,
} as const satisfies CommandOptions;

/** Options for removing a prerequisite from a ticket. */
export const unblockOptions = {
  from: { type: 'string', valueName: 'DEPENDENCY', help: 'Prerequisite to remove from <id> (required)' },
  json: jsonOption,
} as const satisfies CommandOptions;

interface DependencyArguments {
  id: string;
  dependency: string;
  json: boolean;
}

/** Parse the dependent ticket and the required --on prerequisite. */
export function parseBlockArguments(
  { positionals, values }: CommandOptionArguments<typeof blockOptions>,
): ParsedArguments<DependencyArguments> {
  return parseDependencyArguments(positionals, values.on, values.json, 'block', '--on');
}

/** Parse the dependent ticket and the required --from prerequisite. */
export function parseUnblockArguments(
  { positionals, values }: CommandOptionArguments<typeof unblockOptions>,
): ParsedArguments<DependencyArguments> {
  return parseDependencyArguments(positionals, values.from, values.json, 'unblock', '--from');
}

function parseDependencyArguments(
  positionals: readonly string[],
  dependency: string | undefined,
  json: boolean | undefined,
  command: string,
  flag: string,
): ParsedArguments<DependencyArguments> {
  const [id] = positionals;
  if (positionals.length !== 1 || id === undefined || id.trim() === '') {
    return { kind: ArgumentResultKind.error, text: `ticket ${command} requires exactly one nonblank ticket ID.` };
  }

  if (dependency === undefined || dependency.trim() === '') {
    return { kind: ArgumentResultKind.error, text: `${flag} requires a nonblank dependency ticket ID.` };
  }

  return { kind: ArgumentResultKind.parsed, values: { id, dependency, json: json ?? false } };
}
