import { cleanCommand } from './clean/index.ts';
import { createCompletionCommand } from './completion/index.ts';
import { editTitleCommand } from './edit-title/index.ts';
import type { Command } from './command.ts';
import { createHelpCommand } from './help/index.ts';
import { initCommand } from './init/index.ts';
import { projectCommand } from './project/index.ts';
import { ticketCommand } from './ticket/index.ts';
import { validateCommand } from './validate/index.ts';
import { versionCommand } from './version/index.ts';

const registry = new Map<string, Command>([
  ['init', initCommand],
  ['validate', validateCommand],
  ['clean', cleanCommand],
  ['edit-title', editTitleCommand],
  ['ticket', ticketCommand],
  ['project', projectCommand],
  ['version', versionCommand],
]);
registry.set('completion', createCompletionCommand(registry));
registry.set('help', createHelpCommand(registry));

/** Top-level commands keyed by their CLI names for dispatch and help. */
export const commands: ReadonlyMap<string, Command> = registry;
