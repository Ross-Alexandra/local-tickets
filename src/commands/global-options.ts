import type { CommandOptions } from './options.ts';

/** Long flag names for the options that affect CLI dispatch. */
export const globalOptionNames = {
  help: 'help',
  version: 'version',
  root: 'root',
} as const;

/** Options accepted before the top-level command and displayed in global help. */
export const globalOptions = {
  [globalOptionNames.help]: { type: 'boolean', short: 'h', help: 'Show this help' },
  [globalOptionNames.version]: { type: 'boolean', short: 'v', help: 'Show the installed version' },
  [globalOptionNames.root]: { type: 'string', valueName: 'PATH', help: 'Set the project root' },
} as const satisfies CommandOptions;
