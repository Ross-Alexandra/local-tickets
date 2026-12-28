import { defineCommandGroup } from '../group.ts';
import { addCommand } from './add/index.ts';
import { blockCommand, unblockCommand } from './dependency/index.ts';
import { graphCommand } from './graph/index.ts';
import { cancelCommand, doneCommand, reopenCommand, startCommand } from './lifecycle/index.ts';
import { listCommand } from './list/index.ts';
import { nextCommand } from './next/index.ts';
import { priorityCommand } from './priority/index.ts';
import { showCommand } from './show/index.ts';

/** Register ticket operations for grouped dispatch and help. */
export const ticketCommand = defineCommandGroup('ticket', 'Work with tickets', new Map([
  ['show', showCommand],
  ['list', listCommand],
  ['next', nextCommand],
  ['graph', graphCommand],
  ['add', addCommand],
  ['start', startCommand],
  ['done', doneCommand],
  ['cancel', cancelCommand],
  ['reopen', reopenCommand],
  ['priority', priorityCommand],
  ['block', blockCommand],
  ['unblock', unblockCommand],
]));
