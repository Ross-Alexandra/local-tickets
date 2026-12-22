import { expect, it } from '@jest/globals';
import { buildDirectedGraph, type Edge, type GraphIssue } from './index.ts';

it('indexes both directions for a diamond and an isolated node independently of input order', () => {
  const nodes = ['a', 'b', 'c', 'd', 'isolated'];
  const edges = [{ from: 'c', to: 'd' }, { from: 'a', to: 'c' }, { from: 'b', to: 'd' }, { from: 'a', to: 'b' }];
  const graph = buildDirectedGraph(nodes, edges);
  const reversed = buildDirectedGraph([...nodes].reverse(), [...edges].reverse());

  expect([...graph.incoming]).toEqual([['a', []], ['b', ['a']], ['c', ['a']], ['d', ['b', 'c']], ['isolated', []]]);
  expect([...graph.outgoing]).toEqual([['a', ['b', 'c']], ['b', ['d']], ['c', ['d']], ['d', []], ['isolated', []]]);
  expect([...reversed.incoming]).toEqual([...graph.incoming]);
  expect([...reversed.outgoing]).toEqual([...graph.outgoing]);
});

const edge = { from: 'b', to: 'c' };
const self = { from: 'b', to: 'b' };
const cases: [string[], Edge[], GraphIssue][] = [
  [['a', 'a'], [], { kind: 'duplicate-node', id: 'a' }],
  [['b'], [edge], { kind: 'unknown-endpoint', id: 'c', edge }],
  [['c'], [edge], { kind: 'unknown-endpoint', id: 'b', edge }],
  [['b'], [self], { kind: 'self-edge', edge: self }],
  [['b', 'c'], [edge, edge], { kind: 'duplicate-edge', edge }],
  [['a', 'b', 'c'], [edge, { from: 'c', to: 'b' }], { kind: 'cycle', path: ['b', 'c', 'b'] }],
];

it.each(cases)('rejects invalid nodes %j and edges %j', (nodes, edges, issue) => {
  expect(() => buildDirectedGraph(nodes, edges)).toThrow(expect.objectContaining({ issue }));
});
