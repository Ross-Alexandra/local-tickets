import { GraphFormat, type GraphOutput } from '../types.ts';
import { asciiSymbols, unicodeSymbols } from './config.ts';
import { formatHeader, formatLegend, formatRow } from './format.ts';
import { buildTreeLayout } from './layout.ts';

/** Render a newline-terminated dependency tree with a summary and legend. */
export function formatTerminal(
  graph: GraphOutput,
  format: typeof GraphFormat.terminal | typeof GraphFormat.ascii,
): string {
  if (graph.nodes.length === 0) return 'No tickets.\n';

  const symbols = format === GraphFormat.ascii ? asciiSymbols : unicodeSymbols;
  const tree = buildTreeLayout(graph).map(row => formatRow(row, symbols));
  return [formatHeader(graph), '', ...tree, '', formatLegend(symbols), ''].join('\n');
}
