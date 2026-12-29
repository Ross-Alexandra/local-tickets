import { ArgumentResultKind, type ParsedArguments } from '../command.ts';
import type { CommandOptionArguments, CommandOptions } from '../options.ts';

/** Options accepted by clean. */
export const cleanOptions = {
  'dry-run': { type: 'boolean', help: 'Preview retention and ticket moves without changing files' },
} as const satisfies CommandOptions;

/** Parse cleanup arguments before loading the workspace. */
export function parseCleanArguments(
  { positionals, values }: CommandOptionArguments<typeof cleanOptions>,
): ParsedArguments<{ dryRun: boolean }> {
  if (positionals.length !== 0) return { kind: ArgumentResultKind.error, text: 'clean takes no positional arguments.' };

  return { kind: ArgumentResultKind.parsed, values: { dryRun: values['dry-run'] ?? false } };
}
