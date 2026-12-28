import { defineCommand } from '../../command.ts';
import { formatJson } from '../../document-output.ts';
import { withWorkspace } from '../../workspace.ts';
import { graphOptions, parseGraphArguments } from './arguments.ts';
import { formatMermaid } from './mermaid.ts';
import { graphOutput } from './output.ts';
import { GraphFormat } from './types.ts';

/** Show all tickets and dependencies in the validated workspace. */
export const graphCommand = defineCommand({
  description: 'Show the ticket dependency graph',
  usage: 'ticket graph',
  options: graphOptions,
  parseArguments: parseGraphArguments,
  run({ format }, context) {
    return withWorkspace(context, ({ graph }, io) => {
      const output = graphOutput(graph);
      io.stdout(format === GraphFormat.json ? formatJson(output) : formatMermaid(output));
      return 0;
    });
  },
});
