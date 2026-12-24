import type { CommandOptions } from '../../options.ts';

/** Options shared by ticket lifecycle commands. */
export const lifecycleOptions = {
  json: { type: 'boolean', help: 'Print the updated ticket as JSON' },
} as const satisfies CommandOptions;
