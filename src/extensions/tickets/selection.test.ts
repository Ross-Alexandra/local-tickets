import { describe, expect, it } from '@jest/globals';
import { buildProjectCatalog, parseProject, type StoredProject } from '../projects/index.ts';
import {
  compareTicketPriority, filterActiveProjectTickets, parseTicket, resolveTicketProjects,
} from './index.ts';

const createdAt = '2026-12-21T18:00:00Z';

function project(id: string, overrides: Record<string, unknown> = {}, archived = false): StoredProject {
  const metadata = {
    id, title: id, status: 'active', identifiers: { prefix: id.toUpperCase() }, createdAt, ...overrides,
  };

  const document = `<!-- local-tickets-project\n${JSON.stringify(metadata)}\n-->\n`;
  const directory = archived ? 'work/archive/projects' : 'work/projects';

  return { ...parseProject(document, `${directory}/${id}.md`), archived };
}

function ticket(id: string, owner: string, overrides: Record<string, unknown> = {}) {
  const metadata = { id, title: id, project: owner, status: 'open', priority: 0, blockedBy: [], createdAt, ...overrides };
  const document = `<!-- local-tickets\n${JSON.stringify(metadata)}\n-->\n`;

  return parseTicket(document, `work/tickets/${id}.md`);
}

describe('resolveTicketProjects', () => {
  it('reports unknown ownership with the ticket and source path', () => {
    const catalog = buildProjectCatalog([project('core')]);

    expect(() => resolveTicketProjects([ticket('CORE-1', 'missing')], catalog)).toThrow(
      'Ticket "CORE-1" at "work/tickets/CORE-1.md" references unknown project "missing".',
    );
  });

  it.each(['open', 'doing'])('rejects a %s ticket in a closed project', status => {
    const catalog = buildProjectCatalog([project('old', { status: 'closed', closedAt: createdAt })]);

    expect(() => resolveTicketProjects([ticket('OLD-1', 'old', { status })], catalog)).toThrow(
      `Ticket "OLD-1" at "work/tickets/OLD-1.md" is ${status} in closed project "old" at "work/projects/old.md".`,
    );
  });

  it('retains cross-project dependencies and history while filtering unfiltered work to active projects', () => {
    const catalog = buildProjectCatalog([
      project('core', { default: true, priorityAdjustment: -3, identifiers: { prefix: 'NEW' } }),
      project('lab'),
      project('future', { status: 'planned' }),
      project('history', { status: 'closed', closedAt: createdAt }),
      project('old', { status: 'closed', closedAt: createdAt }, true),
    ]);

    const tickets = resolveTicketProjects([
      ticket('CORE-1', 'core', { priority: 1, blockedBy: ['LAB-1', 'FUTURE-1', 'OLD-1', 'HISTORY-1'] }),
      ticket('LAB-1', 'lab'),
      ticket('FUTURE-1', 'future'),
      ticket('OLD-1', 'old', { status: 'done' }),
      ticket('HISTORY-1', 'history', { status: 'cancelled' }),
    ], catalog);

    expect(tickets.map(({ id }) => id)).toEqual(['CORE-1', 'LAB-1', 'FUTURE-1', 'OLD-1', 'HISTORY-1']);
    expect(tickets[0]).toMatchObject({
      priority: 1, priorityAdjustment: -3, effectivePriority: -2, blockedBy: ['LAB-1', 'FUTURE-1', 'OLD-1', 'HISTORY-1'],
    });
    expect(filterActiveProjectTickets(tickets).map(({ id }) => id)).toEqual(['CORE-1', 'LAB-1']);
  });
});

describe('compareTicketPriority', () => {
  it('uses effective priority, chronological creation time, and lexicographic ID in order', () => {
    const catalog = buildProjectCatalog([project('core', { priorityAdjustment: -1 }), project('lab')]);
    const candidates = resolveTicketProjects([
      ticket('LAB-1', 'lab', { createdAt: '2026-12-21T17:00:00.0002Z' }),
      ticket('CORE-3', 'core', { priority: 1, createdAt: '2026-12-21T19:00:00.000100+02:00' }),
      ticket('CORE-2', 'core', { priority: 1, createdAt: '2026-12-21T17:00:00.0001Z' }),
      ticket('CORE-1', 'core'),
    ], catalog);

    expect([...candidates].sort(compareTicketPriority).map(({ id }) => id)).toEqual(['CORE-1', 'CORE-2', 'CORE-3', 'LAB-1']);
  });
});
