import { defineCommand } from '../../command.ts';
import { formatJson } from '../../document-output.ts';
import { withWorkspace } from '../../workspace.ts';
import { graphOptions, parseGraphArguments } from './arguments.ts';
import { formatMermaid } from './mermaid.ts';
import { graphOutput } from './output.ts';
import { formatTerminal } from './terminal/index.ts';
import { GraphFormat, type GraphOutput } from './types.ts';

/** Show all tickets and dependencies in the validated workspace. */
export const graphCommand = defineCommand({
  description: 'Show the ticket dependency graph',
  usage: 'ticket graph',
  options: graphOptions,
  parseArguments: parseGraphArguments,
  run({ format }, context) {
    return withWorkspace(context, ({ graph }, io) => {
      const resolved = format ?? (io.stdoutIsTTY ? GraphFormat.terminal : GraphFormat.mermaid);
      io.stdout(formatGraph(graphOutput(graph), resolved));
      return 0;
    });
  },
});

function formatGraph(graph: GraphOutput, format: GraphFormat): string {
  switch (format) {
    case GraphFormat.json: return formatJson(graph);
    case GraphFormat.mermaid: return formatMermaid(graph);
    case GraphFormat.terminal:
    case GraphFormat.ascii: return formatTerminal(graph, format);
  }
}
