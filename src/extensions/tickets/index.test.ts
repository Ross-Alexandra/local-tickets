import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { loadProjectContext } from '../config/index.ts';
import { buildProjectCatalog, loadProjectCatalog } from '../projects/index.ts';
import { loadTickets, parseTicket } from './index.ts';

const sourcePath = 'work/tickets/CORE-0002.md';
const metadata = {
  id: 'CORE-0002',
  title: 'Add document autosave',
  project: 'core',
  status: 'open',
  priority: 1,
  blockedBy: ['CORE-0001'],
  createdAt: '2026-12-20T18:30:00Z',
};
const body = '\n\n# Add document autosave\n\nPersist editor changes after a short debounce.\n\n'
  + '## Acceptance criteria\n\n- Changes survive application restart.\n'
  + '- Failed writes are surfaced to the user.\n';

function ticketDocument(json: string, markdown = body): string {
  return `<!-- local-tickets\n${json}\n-->${markdown}`;
}

describe('parseTicket', () => {
  it('parses the RFC example and preserves the original body', () => {
    expect(parseTicket(ticketDocument(JSON.stringify(metadata, null, 2)), sourcePath)).toEqual({
      ...metadata,
      sourcePath,
      body,
    });
  });

  it('preserves a leap-day timestamp with fractional seconds and a timezone offset', () => {
    const createdAt = '2024-02-29T23:59:59.1234-08:00';
    const document = ticketDocument(JSON.stringify({ ...metadata, createdAt }));

    expect(parseTicket(document, sourcePath).createdAt).toBe(createdAt);
  });

  it.each([
    ['no heading', '\r\n\r\nPlain body text.\r\n'],
    ['a different heading', '\n\n# A manually edited heading\n'],
  ])('uses the metadata title and preserves a body with %s', (_label, markdown) => {
    expect(parseTicket(ticketDocument(JSON.stringify(metadata), markdown), sourcePath)).toEqual({
      ...metadata,
      sourcePath,
      body: markdown,
    });
  });

  it.each([
    ['missing metadata', body, 'Expected a leading local-tickets metadata comment'],
    ['non-leading metadata', 'Introduction\n' + ticketDocument(JSON.stringify(metadata)), 'Expected a leading local-tickets'],
    ['unclosed metadata', '<!-- local-tickets\n{}', 'Unterminated'],
    ['malformed JSON', ticketDocument('{"id": "CORE-0002",}'), 'Invalid metadata JSON'],
    ['a non-object payload', ticketDocument('[]'), 'Metadata must be a JSON object'],
  ])('reports the source path and reason for %s', (_label, document, detail) => {
    expect(() => parseTicket(document, sourcePath)).toThrow(`"${sourcePath}". ${detail}`);
  });

  it.each([
    ['id', ' '],
    ['title', undefined],
    ['title', ' \t'],
    ['title', 42],
    ['project', undefined],
    ['project', 42],
    ['status', 'ready'],
    ['priority', -1],
    ['priority', 1.5],
    ['priority', '1'],
    ['blockedBy', 'CORE-0001'],
    ['blockedBy', ['']],
    ['blockedBy', [1]],
    ['createdAt', '2026-02-29T18:30:00Z'],
    ['createdAt', '2026-13-01T18:30:00Z'],
    ['createdAt', '2026-12-20'],
    ['createdAt', '2026-12-20T18:30:00'],
  ])('rejects an invalid %s value', (field, value) => {
    const document = ticketDocument(JSON.stringify({ ...metadata, [field]: value }));
    expect(() => parseTicket(document, sourcePath)).toThrow(`"${sourcePath}". ${field} must be`);
  });
});

describe('loadTickets', () => {
  let root: string;
  let directory: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'local-tickets-store-'));
    directory = join(root, 'tracking', 'tickets');
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(root, '.local-tickets'), JSON.stringify({ schemaVersion: 1, directory: 'tracking' }));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('loads only direct Markdown files from the configured directory in filename order', () => {
    const context = loadProjectContext({ root });
    const workspace = context.directory;
    writeFileSync(join(workspace, 'README.md'), 'Control document');
    writeFileSync(join(workspace, 'AGENTS.md'), 'Instructions');
    mkdirSync(context.projectsDirectory);
    writeFileSync(join(context.projectsDirectory, 'core.md'), 'Project document');
    writeFileSync(join(directory, 'notes.txt'), 'Not Markdown');
    mkdirSync(join(directory, 'nested.md'));
    writeFileSync(join(directory, 'nested.md', 'ignored.md'), 'Nested document');

    const filenames = ['z.md', 'A.md', 'a-1.md'];
    const document = ticketDocument(JSON.stringify(metadata));
    for (const filename of filenames) writeFileSync(join(directory, filename), document);

    const firstLoad = loadTickets(context, buildProjectCatalog([]));
    expect(firstLoad.map(ticket => ticket.sourcePath)).toEqual(
      ['A.md', 'a-1.md', 'z.md'].map(filename => join(directory, filename)),
    );
    expect(firstLoad.map(ticket => ticket.id)).toEqual([metadata.id, metadata.id, metadata.id]);

    for (const filename of filenames) rmSync(join(directory, filename));
    for (const filename of filenames.reverse()) writeFileSync(join(directory, filename), document);

    expect(loadTickets(context, buildProjectCatalog([]))).toEqual(firstLoad);
  });

  it('reads flat, project and archived tickets in order even when grouping is disabled', () => {
    writeFileSync(join(root, '.local-tickets'), JSON.stringify({
      schemaVersion: 1, directory: 'tracking', groupTicketsByProject: false,
      retention: { tickets: { strategy: 'archive' }, projects: { strategy: 'archive' } },
    }));
    const context = loadProjectContext({ root });
    const archive = join(context.directory, 'archive', 'tickets');
    const projectArchive = join(context.directory, 'archive', 'projects');
    mkdirSync(archive, { recursive: true });
    mkdirSync(context.projectsDirectory);
    mkdirSync(projectArchive);
    for (const id of ['lab', 'core']) {
      const project = {
        id, title: id, identifiers: { prefix: id }, status: 'closed', createdAt: metadata.createdAt, closedAt: metadata.createdAt,
      };
      const folder = id === 'core' ? projectArchive : context.projectsDirectory;
      writeFileSync(join(folder, id + '.md'), `<!-- local-tickets-project\n${JSON.stringify(project)}\n-->`);
      mkdirSync(join(directory, id));
      mkdirSync(join(archive, id));
    }
    const catalog = loadProjectCatalog(context);
    const paths = [
      join(directory, 'z.md'), join(directory, 'core', 'b.md'), join(directory, 'lab', 'a.md'),
      join(archive, 'z.md'), join(archive, 'core', 'b.md'), join(archive, 'lab', 'a.md'),
    ];
    for (const path of paths) {
      const project = path === paths[2] || path === paths[5] ? 'lab' : 'core';
      writeFileSync(path, ticketDocument(JSON.stringify({ ...metadata, project, status: 'done' })));
    }
    const deeper = join(directory, 'lab', 'deeper');
    mkdirSync(deeper);
    writeFileSync(join(deeper, 'ignored.md'), 'Ignored');
    const tickets = loadTickets(context, catalog);
    expect(tickets.map(ticket => ticket.sourcePath)).toEqual(paths);
    expect(tickets.filter(ticket => ticket.archived)).toEqual(tickets.slice(3));

    rmSync(directory, { recursive: true });
    expect(loadTickets(context, catalog, { allowMissing: true })).toEqual(tickets.slice(3));

    const nested = join(archive, 'core', 'b.md');
    writeFileSync(nested, ticketDocument(JSON.stringify(metadata)));
    expect(() => loadTickets(context, catalog, { allowMissing: true })).toThrow('must be terminal');
    writeFileSync(nested, ticketDocument(JSON.stringify({ ...metadata, project: 'lab', status: 'done' })));
    expect(() => loadTickets(context, catalog, { allowMissing: true })).toThrow('directory requires project "core"');
  });

  it('reports the first malformed candidate in filename order', () => {
    const malformedPath = join(directory, 'a.md');
    writeFileSync(join(directory, 'z.md'), 'Later failure');
    writeFileSync(malformedPath, 'First failure');

    expect(() => loadTickets(loadProjectContext({ root }), buildProjectCatalog([]))).toThrow(
      `${JSON.stringify(malformedPath)}. Expected a leading local-tickets metadata comment.`,
    );
  });
});
