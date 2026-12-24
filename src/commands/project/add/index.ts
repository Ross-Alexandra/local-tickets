import { createProject } from '../../../extensions/workspace/index.ts';
import { defineCommand } from '../../command.ts';
import { runProjectMutation } from '../mutation.ts';
import { addOptions, parseAddArguments } from './arguments.ts';

/** Create a planned project. */
export const addCommand = defineCommand({
  description: 'Create a planned project',
  usage: 'project add <id>',
  options: addOptions,
  parseArguments: parseAddArguments,
  run({ json, ...fields }, context) {
    return runProjectMutation(context, json, workspace => createProject(workspace, {
      ...fields,
      createdAt: new Date().toISOString(),
    }));
  },
});
