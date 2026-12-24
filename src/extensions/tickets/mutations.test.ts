import {
  chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync,
  statSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { loadProjectContext, type ProjectContext } from '../config/index.ts';
import { TicketStatus, type NewTicket } from './types.ts';

const writeStagedFile = jest.fn<typeof writeFileSync>(writeFileSync);
const renameStagedFile = jest.fn<typeof renameSync>(renameSync);
const randomIndex = jest.fn<(max: number) => number>();

jest.unstable_mockModule('node:fs', () => ({
  ...jest.requireActual<typeof import('node:fs')>('node:fs'),
  writeFileSync: writeStagedFile,
  renameSync: renameStagedFile,
}));
jest.unstable_mockModule('node:crypto', () => ({
  ...jest.requireActual<typeof import('node:crypto')>('node:crypto'),
  randomInt: randomIndex,
}));

const { createTicket, updateTicket, parseTicket, serializeTicket } = await import('./index.ts');

const body = '\r\n\r\n# A heading the author picked\r\n\r\nKeep this Markdown.  ';
const contents: NewTicket = {
  title: 'Ticket title',
  status: TicketStatus.open,
  priority: 1,
  blockedBy: [],
  createdAt: '2026-12-20T18:30:00Z',
  body,
};

describe('ticket mutations', () => {
  let root: string;
  let context: ProjectContext;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'local-tickets-mutations-'));
    const work = join(root, 'tracking');
    mkdirSync(join(work, 'projects'), { recursive: true });
    mkdirSync(join(work, 'tickets'));
    writeFileSync(join(root, '.local-tickets'), JSON.stringify({ schemaVersion: 1, directory: 'tracking' }));
    context = loadProjectContext({ root });
    writeProject('core', {});
    randomIndex.mockReset();
    writeStagedFile.mockReset().mockImplementation(writeFileSync);
    renameStagedFile.mockReset().mockImplementation(renameSync);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('uses the sequential defaults and writes canonical metadata followed by the exact body', () => {
    const title = 'Title with --> text';
    const { ticket, graph } = createTicket(context, { ...contents, title });
    const document = readFileSync(ticket.sourcePath, 'utf8');
    const metadata = {
      id: 'LT-0001', title, project: 'core', status: 'open',
      priority: 1, blockedBy: [], createdAt: contents.createdAt,
    };

    expect(document).toBe(
      `<!-- local-tickets\n${JSON.stringify(metadata, null, 2).replace('-->', '--\\u003e')}\n-->${body}`,
    );
    expect(parseTicket(document, ticket.sourcePath)).toEqual(ticket);
    expect(serializeTicket(ticket)).toBe(document);
    expect(graph.readiness.get('LT-0001')).toEqual({ state: 'ready' });
  });

  it('uses the largest matching local number and skips a candidate owned by another project', () => {
    writeProject('core', { prefix: 'CORE', padding: 2 }, true);
    writeProject('other', { prefix: 'OTHER' });
    createTicket(context, { ...contents, id: 'CORE-9' });
    createTicket(context, { ...contents, id: 'CORE-003' });
    createTicket(context, { ...contents, id: 'CORE-99x' });
    createTicket(context, { ...contents, id: 'CORE-0100', project: 'other' });
    createTicket(context, { ...contents, id: 'CORE-10', project: 'other' });

    expect(createTicket(context, contents).ticket.id).toBe('CORE-11');
  });

  it('increments beyond the padding without losing precision', () => {
    createTicket(context, { ...contents, id: 'LT-9007199254740993' });

    expect(createTicket(context, contents).ticket.id).toBe('LT-9007199254740994');
  });

  it.each([
    { strategy: 'numeric', alphabetSize: 10, prefix: 'NUM', last: '9', length: 3 },
    { strategy: 'alphanumeric', alphabetSize: 32, prefix: 'ALPHA', last: 'Z', length: 5 },
  ])('retries $strategy collisions across projects and honors the prefix and length',
    ({ strategy, alphabetSize, prefix, last, length }) => {
      writeProject('core', { strategy, prefix, length }, true);
      writeProject('other', { prefix: 'OTHER' });
      createTicket(context, { ...contents, id: `${prefix}-${'0'.repeat(length)}`, project: 'other' });
      for (let index = 0; index < length; index++) randomIndex.mockReturnValueOnce(0);

      randomIndex.mockImplementation(max => max - 1);

      expect(createTicket(context, contents).ticket.id).toBe(`${prefix}-${last.repeat(length)}`);
      expect(randomIndex.mock.calls).toEqual(Array.from({ length: length * 2 }, () => [alphabetSize]));
    });

  it('reports failed random allocation without publishing a ticket', () => {
    writeProject('core', { strategy: 'numeric', length: 1 });
    createTicket(context, { ...contents, id: 'LT-0' });
    randomIndex.mockReturnValue(0);

    expect(() => createTicket(context, contents)).toThrow('Could not allocate a unique ticket ID');
    expect(readdirSync(context.ticketsDirectory)).toEqual(['LT-0.md']);
  });

  it('ignores an incomplete staging file left by an interrupted write', () => {
    writeFileSync(join(context.ticketsDirectory, '.local-tickets-interrupted.tmp'), '<!-- local-tickets\n');

    const result = createTicket(context, contents);

    expect([...result.graph.byId.keys()]).toEqual(['LT-0001']);
  });

  it('keeps existing IDs and dependencies stable after settings change or a ticket moves', () => {
    const first = createTicket(context, contents).ticket;
    const second = createTicket(context, { ...contents, blockedBy: [first.id] }).ticket;
    writeProject('core', { prefix: 'NEW', padding: 2 }, true);
    writeProject('other', { prefix: 'OTHER' });

    const created = createTicket(context, contents);
    const moved = updateTicket(context, first.id, { project: 'other', status: TicketStatus.done });

    expect(created.ticket.id).toBe('NEW-01');
    expect(moved.ticket).toMatchObject({ id: first.id, project: 'other', sourcePath: first.sourcePath });
    expect(moved.graph.blockedBy.get(second.id)).toEqual([first.id]);
    expect(moved.graph.readiness.get(second.id)).toEqual({ state: 'ready' });
  });

  it('rejects explicit duplicates across projects and in the configured archive', () => {
    const archive = join(context.directory, 'archive', 'tickets');
    mkdirSync(archive, { recursive: true });
    writeFileSync(join(root, '.local-tickets'), JSON.stringify({
      schemaVersion: 1, directory: 'tracking', retention: { tickets: { strategy: 'archive' } },
    }));
    context = loadProjectContext({ root });
    writeProject('other', { prefix: 'OTHER' }, true);
    writeFileSync(join(archive, 'history.md'), serializeTicket({
      ...contents, project: 'core', id: 'HISTORIC', status: TicketStatus.done,
    }));

    expect(() => createTicket(context, { ...contents, id: 'HISTORIC' })).toThrow('Duplicate ticket ID "HISTORIC"');
    expect(createTicket(context, { ...contents, blockedBy: ['HISTORIC'] }).graph.readiness.get('OTHER-0001'))
      .toEqual({ state: 'ready' });
  });

  it.each(['../outside', 'nested/path', 'nested\\path', 'C:drive', 'NUL', ' '])('rejects unsafe new IDs such as %j', id => {
    expect(() => createTicket(context, { ...contents, id })).toThrow('cannot be used as a ticket filename');
    expect(readdirSync(context.ticketsDirectory)).toEqual([]);
  });

  it('rejects mutations through a tickets directory that points outside the workspace', () => {
    const outside = join(root, 'outside');
    mkdirSync(outside);
    rmSync(context.ticketsDirectory, { recursive: true });
    symlinkSync(outside, context.ticketsDirectory, 'junction');

    expect(() => createTicket(context, contents)).toThrow('must be inside the workspace');
    expect(readdirSync(outside)).toEqual([]);
  });

  it('updates the original filename and preserves unrelated metadata, body, and permissions', () => {
    const path = join(context.ticketsDirectory, 'custom-name.md');
    const text = serializeTicket({ ...contents, id: 'CUSTOM', project: 'core' }, { note: { author: 'local' } });
    writeFileSync(path, text);
    chmodSync(path, 0o640);
    const originalMode = statSync(path).mode & 0o777;

    const { ticket } = updateTicket(context, 'CUSTOM', { priority: 5 });

    expect(ticket).toMatchObject({ id: 'CUSTOM', priority: 5, body, sourcePath: path });
    expect(readFileSync(path, 'utf8')).toBe(text.replace('"priority": 1', '"priority": 5'));
    expect(statSync(path).mode & 0o777).toBe(originalMode);
    expect(readdirSync(context.ticketsDirectory)).toEqual(['custom-name.md']);
  });

  it('validates new and updated tickets against the full graph before staging', () => {
    const first = createTicket(context, contents).ticket;
    const second = createTicket(context, { ...contents, blockedBy: [first.id] }).ticket;
    const before = [first, second].map(ticket => readFileSync(ticket.sourcePath));
    writeStagedFile.mockClear();

    expect(() => createTicket(context, { ...contents, blockedBy: ['MISSING'] })).toThrow('lists missing dependency');
    expect(() => updateTicket(context, first.id, { blockedBy: [second.id] })).toThrow('Dependency cycle');
    expect(() => updateTicket(context, first.id, { priority: -1 })).toThrow('priority must be');
    expect(writeStagedFile).not.toHaveBeenCalled();
    expect([first, second].map(ticket => readFileSync(ticket.sourcePath))).toEqual(before);
  });

  it.each(['write', 'rename'])('preserves the original and removes the temporary file after a failed %s', operation => {
    const { ticket } = createTicket(context, contents);
    const before = readFileSync(ticket.sourcePath);
    if (operation === 'write') {
      writeStagedFile.mockImplementationOnce(fd => {
        writeFileSync(fd, 'partially written');
        throw new Error('simulated write failure');
      });
    } else {
      renameStagedFile.mockImplementationOnce(() => {
        throw new Error('simulated rename failure');
      });
    }

    expect(() => updateTicket(context, ticket.id, { priority: 2 })).toThrow(`simulated ${operation} failure`);
    expect(readFileSync(ticket.sourcePath)).toEqual(before);
    expect(readdirSync(context.ticketsDirectory)).toEqual(['LT-0001.md']);
  });

  it('does not overwrite a competing destination created during staging', () => {
    const destination = join(context.ticketsDirectory, 'LT-0001.md');
    const competingDocument = serializeTicket({ ...contents, id: 'LT-0001', title: 'Other work', project: 'core' });
    writeStagedFile.mockImplementationOnce((fd, data, options) => {
      writeFileSync(fd, data, options);
      writeFileSync(destination, competingDocument);
    });

    expect(() => createTicket(context, contents)).toThrow('Could not write ticket');
    expect(readFileSync(destination, 'utf8')).toBe(competingDocument);
    expect(readdirSync(context.ticketsDirectory)).toEqual(['LT-0001.md']);
  });

  function writeProject(id: string, identifiers: Record<string, unknown>, isDefault = false): void {
    const fields = { id, title: id, status: 'active', identifiers, default: isDefault, createdAt: contents.createdAt };
    writeFileSync(join(context.projectsDirectory, `${id}.md`), `<!-- local-tickets-project\n${JSON.stringify(fields)}\n-->\n`);
  }
});
