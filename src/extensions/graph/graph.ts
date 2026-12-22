import type { DirectedGraph, Edge, GraphIssue } from './types.ts';

/** A structural failure encountered while building a directed graph. */
export class GraphError extends Error {
  constructor(readonly issue: GraphIssue) {
    super(describeIssue(issue));
    this.name = 'GraphError';
  }
}

/**
 * Build deterministic adjacency indexes for a directed acyclic graph.
 * @throws {GraphError} If any node or edge violates a graph invariant.
 */
export function buildDirectedGraph(nodeIds: readonly string[], edges: readonly Edge[]): DirectedGraph {
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();

  for (const id of [...nodeIds].sort()) {
    if (outgoing.has(id)) throw new GraphError({ kind: 'duplicate-node', id });

    incoming.set(id, []);
    outgoing.set(id, []);
  }

  for (const edge of [...edges].sort(compareEdges)) {
    const targets = outgoing.get(edge.from);
    if (!targets) throw new GraphError({ kind: 'unknown-endpoint', id: edge.from, edge });

    const sources = incoming.get(edge.to);
    if (!sources) throw new GraphError({ kind: 'unknown-endpoint', id: edge.to, edge });
    if (edge.from === edge.to) throw new GraphError({ kind: 'self-edge', edge });
    if (targets.at(-1) === edge.to) throw new GraphError({ kind: 'duplicate-edge', edge });

    targets.push(edge.to);
    sources.push(edge.from);
  }

  assertAcyclic(outgoing);

  return { incoming, outgoing };
}

function compareEdges(first: Edge, second: Edge): number {
  if (first.from !== second.from) return first.from < second.from ? -1 : 1;
  if (first.to === second.to) return 0;

  return first.to < second.to ? -1 : 1;
}

function assertAcyclic(outgoing: ReadonlyMap<string, readonly string[]>): void {
  const completed = new Set<string>();
  const active = new Map<string, number>();
  const stack: { id: string; neighbors: Iterator<string> }[] = [];

  function visit(id: string, neighbors: readonly string[]): void {
    active.set(id, stack.length);
    stack.push({ id, neighbors: neighbors.values() });
  }

  for (const [root, neighbors] of outgoing) {
    if (completed.has(root)) continue;

    visit(root, neighbors);
    let current = stack.at(-1);
    while (current) {
      const next = current.neighbors.next();
      if (next.done === true) {
        completed.add(current.id);
        active.delete(current.id);
        stack.pop();
      } else {
        const target = next.value;
        const cycleStart = active.get(target);
        if (cycleStart !== undefined) {
          const path = stack.slice(cycleStart).map(({ id }) => id);
          throw new GraphError({ kind: 'cycle', path: [...path, target] });
        }
        const targetNeighbors = outgoing.get(target);
        if (!completed.has(target) && targetNeighbors) visit(target, targetNeighbors);
      }

      current = stack.at(-1);
    }
  }
}

function describeIssue(issue: GraphIssue): string {
  switch (issue.kind) {
    case 'duplicate-node': return `Duplicate node ${JSON.stringify(issue.id)}.`;
    case 'unknown-endpoint': return `Unknown endpoint ${JSON.stringify(issue.id)}.`;
    case 'duplicate-edge':
    case 'self-edge':
      return `${issue.kind === 'duplicate-edge' ? 'Duplicate' : 'Self'} edge ${JSON.stringify(issue.edge.from)} → ${JSON.stringify(issue.edge.to)}.`;
    case 'cycle': return `Cycle: ${issue.path.map(id => JSON.stringify(id)).join(' → ')}.`;
  }
}
