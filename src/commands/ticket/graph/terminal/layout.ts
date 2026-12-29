import type { GraphOutput } from '../types.ts';
import type { TreeRow } from './types.ts';

/** Visit roots and dependents in ID order, expanding each ticket on its first visit. */
export function buildTreeLayout({ nodes }: GraphOutput): TreeRow[] {
  const tickets = new Map(nodes.map(ticket => [ticket.id, ticket]));
  const expanded = new Set<string>();
  const rows: TreeRow[] = [];

  // Push roots and siblings in reverse so the stack visits the lowest ID first.
  const pending: Omit<TreeRow, 'isReference'>[] = nodes
    .filter(ticket => ticket.blockedBy.length === 0)
    .reverse()
    .map(ticket => ({ ticket, ancestors: [], branch: undefined }));

  while (true) {
    const row = pending.pop();
    if (!row) return rows;

    const { ticket, ancestors, branch } = row;
    const isReference = expanded.has(ticket.id);
    rows.push({ ...row, isReference });
    if (isReference) continue;

    expanded.add(ticket.id);
    const childAncestors = branch ? [...ancestors, branch] : ancestors;
    for (const [index, id] of [...ticket.blocks.entries()].reverse()) {
      const child = tickets.get(id);
      if (!child) throw new Error(`Missing dependent ticket ${id}.`);

      pending.push({
        ticket: child,
        ancestors: childAncestors,
        branch: { hasFollowingSibling: index < ticket.blocks.length - 1 },
      });
    }
  }
}
