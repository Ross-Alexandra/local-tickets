import type { TicketReadiness } from '../../../extensions/tickets/index.ts';
import type { Edge } from '../../../extensions/graph/index.ts';
import type { GraphNode, GraphOutput } from './types.ts';

const styles = {
  ready: 'fill:#dcfce7,stroke:#15803d,stroke-width:2px',
  blocked: 'fill:#fef3c7,stroke:#92400e,stroke-dasharray:6 3',
  doing: 'fill:#dbeafe,stroke:#1d4ed8,stroke-width:4px',
  done: 'fill:#e4eee8,stroke:#52705c,stroke-width:1px',
  cancelled: 'fill:#e5e7eb,stroke:#4b5563,stroke-dasharray:2 3',
} satisfies Record<TicketReadiness['state'], string>;

/** Render a left-to-right flowchart with generated identifiers and literal ticket labels. */
export function formatMermaid({ nodes, edges }: GraphOutput): string {
  const identifiers = new Map(nodes.map((node, index) => [node.id, `n${index}`]));
  const declarations = nodes.map(node => formatNode(node, identifiers));
  const connections = edges.map(edge => formatEdge(edge, identifiers));

  return ['flowchart LR', ...declarations, ...connections, ...formatStyles(nodes), ''].join('\n');
}

function formatNode(node: GraphNode, identifiers: ReadonlyMap<string, string>): string {
  const name = identifiers.get(node.id);
  return `  ${name}["${formatNodeLabel(node)}"]:::${node.readiness.state}`;
}

function formatNodeLabel(node: GraphNode): string {
  const title = escapeLabel(`${node.id}: ${node.title}`);
  const details = [
    escapeLabel(node.project),
    node.readiness.state.toUpperCase(),
    `Priority ${node.priority}`,
    `Effective ${node.effectivePriority}`,
  ];

  return `${title}<br/>${details.join(' | ')}`;
}

function escapeLabel(text: string): string {
  // Mermaid decimal entities keep punctuation inside the quoted label.
  return text.replace(/\s+/gu, ' ').trim().replace(/["&<>#%`[\]\\]/gu, char => `#${char.charCodeAt(0)};`);
}

function formatEdge({ from, to }: Edge, identifiers: ReadonlyMap<string, string>): string {
  return `  ${identifiers.get(from)} --> ${identifiers.get(to)}`;
}

function formatStyles(nodes: readonly GraphNode[]): string[] {
  if (nodes.length === 0) return [];

  return Object.entries(styles).map(([state, style]) => `  classDef ${state} ${style},color:#17212b`);
}
