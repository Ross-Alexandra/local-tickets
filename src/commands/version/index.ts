import { readFileSync } from 'node:fs';
import { ArgumentResultKind, defineCommand, type CommandIO } from '../command.ts';

/** Print the installed package version. */
export const versionCommand = defineCommand({
  description: 'Show the installed version',
  parseArguments(args) {
    if (args.length) return { kind: ArgumentResultKind.error, text: 'Usage: local-tickets version' };

    return { kind: ArgumentResultKind.parsed, values: undefined };
  },
  run(_args, { io }) {
    return showVersion(io);
  },
});

/**
 * Read the installed package metadata and format its version for stdout.
 * @throws If package metadata cannot be read or parsed, or has no version string.
 */
function showVersion(io: CommandIO): number {
  // Resolve package metadata relative to the installed CLI so it works from any directory.
  const metadata: unknown = JSON.parse(
    readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
  );

  if (
    typeof metadata !== 'object' ||
    metadata === null ||
    !('version' in metadata) ||
    typeof metadata.version !== 'string'
  ) {
    throw new Error('Package metadata is missing a version.');
  }

  io.stdout(`${metadata.version}\n`);
  return 0;
}
