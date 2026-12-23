import { defineCommandGroup } from '../group.ts';
import { listCommand } from './list/index.ts';
import { nextCommand } from './next/index.ts';
import { showCommand } from './show/index.ts';

/** Register ticket operations for grouped dispatch and help. */
export const ticketCommand = defineCommandGroup('ticket', 'Work with tickets', new Map([
  ['show', showCommand],
  ['list', listCommand],
  ['next', nextCommand],
]));
