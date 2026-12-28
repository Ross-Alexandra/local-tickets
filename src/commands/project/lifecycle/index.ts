import type { ProjectTransition } from '../../../extensions/projects/index.ts';
import { transitionWorkspaceProject } from '../../../extensions/workspace/index.ts';
import { ArgumentResultKind, defineCommand } from '../../command.ts';
import { parseDocumentId } from '../../document-arguments.ts';
import { runProjectMutation } from '../mutation.ts';
import { lifecycleOptions } from './arguments.ts';

/** Start a planned project. */
export const startCommand = defineLifecycleCommand('start', 'Start a planned project');

/** Explicitly close an active project. */
export const closeCommand = defineLifecycleCommand('close', 'Close an active project');

/** Return a closed project to active. */
export const reopenCommand = defineLifecycleCommand('reopen', 'Reopen a closed project');

function defineLifecycleCommand(name: ProjectTransition, description: string) {
  return defineCommand({
    description,
    usage: `project ${name} <id>`,
    options: lifecycleOptions,
    parseArguments: args => parseDocumentId(args) ?? {
      kind: ArgumentResultKind.error,
      text: `project ${name} requires exactly one nonblank project ID.`,
    },
    run({ id, json }, context) {
      return runProjectMutation(context, json, workspace => transitionWorkspaceProject(workspace, id, name));
    },
  });
}
