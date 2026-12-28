import type { Edge } from '../../../extensions/graph/index.ts';
import type { ticketSummary } from '../output.ts';

/** Formats supported by ticket graph. */
export const GraphFormat = {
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

/** Ordered ticket summaries and blocker-to-dependent edges for both renderers. */
export interface GraphOutput {
  nodes: ReturnType<typeof ticketSummary>[];
  edges: Edge[];
}
