import type { CommandOptions } from '../../options.ts';

/** Options accepted by project lifecycle commands. */
export const lifecycleOptions = {
  json: { type: 'boolean', help: 'Print the updated project as JSON' },
} as const satisfies CommandOptions;
