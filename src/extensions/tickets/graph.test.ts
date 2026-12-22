import { expect, it } from '@jest/globals';
import { buildProjectCatalog, parseProject } from '../projects/index.ts';
import { buildTicketGraph, getReadyTickets, parseTicket } from './index.ts';

const createdAt = '2026-12-21T18:00:00Z';

function project(id: string, fields: Record<string, unknown> = {}) {
  const metadata = { id, title: id, identifiers: { prefix: id.toUpperCase() }, status: 'active', createdAt, ...fields };
  return { ...parseProject(`<!-- local-tickets-project\n${JSON.stringify(metadata)}\n-->`, `projects/${id}.md`), archived: false };
}

function ticket(id: string, fields: Record<string, unknown> = {}, path = `tickets/${id}.md`) {
  const metadata = { id, title: id, project: 'core', status: 'open', priority: 0, blockedBy: [], createdAt, ...fields };
  return parseTicket(`<!-- local-tickets\n${JSON.stringify(metadata)}\n-->`, path);
}

const catalog = buildProjectCatalog([
  project('core'),
  project('lab', { priorityAdjustment: -2 }),
  project('history', { status: 'closed', closedAt: createdAt }),
]);

it('analyzes cross-project dependencies and selects ready tickets by effective priority, date, and ID', () => {
  const graph = buildTicketGraph([
    ticket('CORE-CANCELLED', { status: 'cancelled' }),
    ticket('CORE-DOING', { status: 'doing' }),
    ticket('HISTORY-DONE', { project: 'history', status: 'done' }),
    ticket('CORE-BLOCKED', { blockedBy: ['HISTORY-DONE', 'CORE-CANCELLED', 'CORE-DOING', 'CORE-B'] }),
    ticket('CORE-B'),
    ticket('CORE-A'),
    ticket('CORE-OLDER', { createdAt: '2026-12-21T17:00:00Z' }),
    ticket('LAB-READY', { project: 'lab', priority: 1, blockedBy: ['HISTORY-DONE'] }),
  ], catalog);

  expect([...graph.readiness]).toEqual([
    ['CORE-A', { state: 'ready' }],
    ['CORE-B', { state: 'ready' }],
    ['CORE-BLOCKED', { state: 'blocked', unsatisfiedDependencies: ['CORE-B', 'CORE-CANCELLED', 'CORE-DOING'] }],
    ['CORE-CANCELLED', { state: 'cancelled' }],
    ['CORE-DOING', { state: 'doing' }],
    ['CORE-OLDER', { state: 'ready' }],
    ['HISTORY-DONE', { state: 'done' }],
    ['LAB-READY', { state: 'ready' }],
  ]);
  expect(graph.blocks.get('HISTORY-DONE')).toEqual(['CORE-BLOCKED', 'LAB-READY']);
  expect(graph.blockedBy.get('CORE-BLOCKED')).toEqual(['CORE-B', 'CORE-CANCELLED', 'CORE-DOING', 'HISTORY-DONE']);
  expect(getReadyTickets(graph).map(({ id }) => id)).toEqual(['LAB-READY', 'CORE-OLDER', 'CORE-A', 'CORE-B']);
  expect(getReadyTickets(graph, candidate => candidate.project === 'lab')).toMatchObject([
    { id: 'LAB-READY', priority: 1, priorityAdjustment: -2, effectivePriority: -1 },
  ]);
});

it.each([
  [[ticket('A'), ticket('A', {}, 'tickets/copy.md')], 'Duplicate ticket ID "A" in "tickets/A.md", "tickets/copy.md"'],
  [[ticket('A', { blockedBy: ['B'] })], 'Ticket "A" at "tickets/A.md" lists missing dependency "B" in blockedBy'],
  [[ticket('A', { blockedBy: ['B', 'B'] }), ticket('B')], 'lists dependency "B" more than once in blockedBy'],
  [[ticket('A', { blockedBy: ['A'] })], 'Ticket "A" at "tickets/A.md" lists itself in blockedBy'],
  [[ticket('A', { blockedBy: ['B'] }), ticket('B', { project: 'lab', status: 'done', blockedBy: ['A'] })],
    'Dependency cycle: "A" at "tickets/A.md" → "B" at "tickets/B.md" → "A" at "tickets/A.md"'],
  [[ticket('A', { project: 'unknown' })], 'references unknown project "unknown"'],
])('reports source-aware errors for invalid tickets %#', (tickets, message) => {
  expect(() => buildTicketGraph(tickets, catalog)).toThrow(message);
});
