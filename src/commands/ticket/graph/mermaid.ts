import type { TicketReadiness } from '../../../extensions/tickets/index.ts';
import type { GraphOutput } from './types.ts';

const styles = {
  ready: 'fill:#dcfce7,stroke:#15803d,stroke-width:2px',
  blocked: 'fill:#fef3c7,stroke:#92400e,stroke-dasharray:6 3',
  doing: 'fill:#dbeafe,stroke:#1d4ed8,stroke-width:4px',
  done: 'fill:#e4eee8,stroke:#52705c,stroke-width:1px',
  cancelled: 'fill:#e5e7eb,stroke:#4b5563,stroke-dasharray:2 3',
} satisfies Record<TicketReadiness['state'], string>;

/** Render a left-to-right flowchart with generated identifiers and literal ticket labels. */
export function formatMermaid({ nodes, edges }: GraphOutput): string {
  const lines = ['flowchart LR'];
  const identifiers = new Map<string, string>();
  for (const [index, node] of nodes.entries()) {
    const name = `n${index}`;
    identifiers.set(node.id, name);

    const state = node.readiness.state;
    const title = escapeLabel(`${node.id}: ${node.title}`);
    const details = `${escapeLabel(node.project)} | ${state.toUpperCase()} | Priority ${node.priority} | Effective ${node.effectivePriority}`;
    lines.push(`  ${name}["${title}<br/>${details}"]:::${state}`);
  }

  for (const { from, to } of edges) {
    lines.push(`  ${identifiers.get(from)} --> ${identifiers.get(to)}`);
  }

  if (nodes.length > 0) {
    for (const [state, style] of Object.entries(styles)) {
      lines.push(`  classDef ${state} ${style},color:#17212b`);
    }
  }

  return lines.join('\n') + '\n';
}

function escapeLabel(text: string): string {
  // Mermaid decimal entities keep punctuation inside the quoted label.
  return text.replace(/\s+/gu, ' ').trim().replace(/["&<>#%`[\]\\]/gu, char => `#${char.charCodeAt(0)};`);
}
