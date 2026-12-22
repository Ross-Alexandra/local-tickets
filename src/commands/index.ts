import type { Command } from './command.ts';
import { createHelpCommand } from './help/index.ts';
import { versionCommand } from './version/index.ts';

const registry = new Map<string, Command>([['version', versionCommand]]);
registry.set('help', createHelpCommand(registry));

/** Top-level commands keyed by their CLI names for dispatch and help. */
export const commands: ReadonlyMap<string, Command> = registry;
