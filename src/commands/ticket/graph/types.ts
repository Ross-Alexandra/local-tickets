import type { Edge } from '../../../extensions/graph/index.ts';
import type { ticketSummary } from '../output.ts';

/** Formats supported by ticket graph. */
export const GraphFormat = {
  terminal: 'terminal',
  ascii: 'ascii',
  mermaid: 'mermaid',
  json: 'json',
} as const;

/** A validated graph output format. */
export type GraphFormat = (typeof GraphFormat)[keyof typeof GraphFormat];

const formats: readonly string[] = Object.values(GraphFormat);

/** Check a command-line value against the supported graph formats. */
export function isGraphFormat(value: unknown): value is GraphFormat {
  return typeof value === 'string' && formats.includes(value);
}

/** Ticket summary shared by graph renderers. */
export type GraphNode = ReturnType<typeof ticketSummary>;

/** Ordered ticket summaries and blocker-to-dependent edges for graph output. */
export interface GraphOutput {
  nodes: GraphNode[];
  edges: Edge[];
}
