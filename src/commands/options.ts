import { parseArgs, types, type ParseArgsOptionsConfig } from 'node:util';
import { ArgumentResultKind } from './command.ts';

/** Parse a command's strict option schema and return positionals for command-specific validation. */
export function parseCommandOptions<const Options extends ParseArgsOptionsConfig>(args: string[], options: Options) {
  try {
    const values = parseArgs({ args, options, allowPositionals: true });
    return { kind: ArgumentResultKind.parsed, values } as const;
  } catch (error) {
    if (!types.isNativeError(error) || error.name !== 'TypeError') throw error;

    return { kind: ArgumentResultKind.error, text: error.message } as const;
  }
}
