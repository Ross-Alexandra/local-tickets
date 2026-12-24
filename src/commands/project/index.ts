import { defineCommandGroup } from '../group.ts';
import { addCommand } from './add/index.ts';
import { closeCommand, reopenCommand, startCommand } from './lifecycle/index.ts';
import { listCommand } from './list/index.ts';
import { showCommand } from './show/index.ts';

/** Register project operations for grouped dispatch and help. */
export const projectCommand = defineCommandGroup('project', 'Work with projects', new Map([
  ['add', addCommand],
  ['show', showCommand],
  ['list', listCommand],
  ['start', startCommand],
  ['close', closeCommand],
  ['reopen', reopenCommand],
]));
