import { expect, test } from '@jest/globals';
import { GraphFormat, type GraphNode, type GraphOutput } from '../types.ts';
import { formatTerminal } from './index.ts';
import { buildTreeLayout } from './layout.ts';

const graph: GraphOutput = {
  nodes: [
    ticket('A', [], ['B', 'C']),
    ticket('B', ['A'], ['D']),
    ticket('C', ['A'], ['D']),
    ticket('D', ['B', 'C'], ['E']),
    ticket('E', ['D'], []),
    ticket('F', [], []),
  ],
  edges: [
    { from: 'A', to: 'B' }, { from: 'A', to: 'C' }, { from: 'B', to: 'D' },
    { from: 'C', to: 'D' }, { from: 'D', to: 'E' },
  ],
};

test('expands shared dependents once and preserves isolated roots and ancestor guides', () => {
  const rows = buildTreeLayout(graph);
  expect(rows.map(row => [
    row.ticket.id,
    row.ancestors.map(branch => branch.hasFollowingSibling),
    row.branch?.hasFollowingSibling,
    row.isReference,
  ])).toEqual([
    ['A', [], undefined, false],
    ['B', [], true, false],
    ['D', [true], false, false],
    ['E', [true, false], false, false],
    ['C', [], false, false],
    ['D', [false], false, true],
    ['F', [], undefined, false],
  ]);
});

test('draws continuous guides and references in both alphabets', () => {
  expect(formatTerminal(graph, GraphFormat.terminal)).toContain([
    '◆ A  A',
    '├── ○ B  B',
    '│   └── ○ D  D',
    '│       └── ○ E  E',
    '└── ○ C  C',
    '    └── ↪ D  D',
    '◆ F  F',
  ].join('\n'));
  expect(formatTerminal(graph, GraphFormat.ascii)).toContain([
    '[R] A  A',
    '|-- [B] B  B',
    '|   \\-- [B] D  D',
    '|       \\-- [B] E  E',
    '\\-- [B] C  C',
    '    \\-- -> D  D',
    '[R] F  F',
  ].join('\n'));
});

test('keeps control characters out of labels and preserves Unicode text', () => {
  const node = { ...ticket('A', [], []), title: '  🛠 Build\n\ttools\r\u001b[2J\u0007' };
  const output = formatTerminal({ nodes: [node], edges: [] }, GraphFormat.terminal);
  expect(output.split('\n')[2]).toBe('◆ A  🛠 Build tools [2J');
});

function ticket(id: string, blockedBy: string[], blocks: string[]): GraphNode {
  return {
    id, title: id, project: 'core', status: 'open', priority: 2, priorityAdjustment: 0, effectivePriority: 2,
    createdAt: '2026-12-20T20:00:00Z', blockedBy, blocks,
    readiness: blockedBy.length ? { state: 'blocked', unsatisfiedDependencies: blockedBy } : { state: 'ready' },
  };
}
