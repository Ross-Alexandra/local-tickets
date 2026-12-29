import {
  existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import type { ProjectContext } from '../config/index.ts';

const link = jest.fn<typeof linkSync>(linkSync);
const unlink = jest.fn<typeof unlinkSync>(unlinkSync);
jest.unstable_mockModule('node:fs', () => ({
  ...jest.requireActual<typeof import('node:fs')>('node:fs'),
  linkSync: link,
  unlinkSync: unlink,
}));

const { loadProjectContext } = await import('../config/index.ts');
const { cleanWorkspace } = await import('./index.ts');
let root: string;
let context: ProjectContext;
let source: string;
let target: string;
const createdAt = '2026-12-20T20:00:00Z';

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'local-tickets-clean-'));
  writeFileSync(join(root, '.local-tickets'), '{"schemaVersion":1,"directory":"work"}');
  context = loadProjectContext({ root });
  mkdirSync(context.projectsDirectory, { recursive: true });
  mkdirSync(context.ticketsDirectory);
  writeProject('core');
  source = join(context.ticketsDirectory, 'A.md');
  target = join(context.ticketsDirectory, 'core', 'A.md');
  writeTicket(source, 'A', 'core');
});

afterEach(() => {
  link.mockReset().mockImplementation(linkSync);
  unlink.mockReset().mockImplementation(unlinkSync);
  rmSync(root, { recursive: true, force: true });
});

it('preserves a competing destination created after preflight', () => {
  const before = readFileSync(source);
  link.mockImplementationOnce((from, to) => {
    writeFileSync(to, 'concurrent file');
    linkSync(from, to);
  });

  expect(() => cleanWorkspace(context, false)).toThrow('Could not move ticket "A"');
  expect(readFileSync(source)).toEqual(before);
  expect(readFileSync(target, 'utf8')).toBe('concurrent file');
});

it('rolls back a failed unlink and skips previously completed moves on retry', () => {
  const second = join(context.ticketsDirectory, 'B.md');
  writeTicket(second, 'B', 'core');
  unlink.mockImplementationOnce(unlinkSync).mockImplementationOnce(() => { throw new Error('busy'); });

  expect(() => cleanWorkspace(context, false)).toThrow(/move ticket "B".*busy.*Already completed: move ticket "A"/u);
  expect(existsSync(target)).toBe(true);
  expect(existsSync(second)).toBe(true);
  expect(existsSync(join(context.ticketsDirectory, 'core', 'B.md'))).toBe(false);
  expect(cleanWorkspace(context, false).moves.map(move => move.id)).toEqual(['B']);
});

it('leaves a replaced destination untouched and reports both paths if rollback is unsafe', () => {
  const before = readFileSync(source);
  unlink.mockImplementationOnce(() => {
    unlinkSync(target);
    writeFileSync(target, 'replacement');
    throw new Error('busy');
  });

  expect(() => cleanWorkspace(context, false)).toThrow(
    `Inspect ${JSON.stringify(source)} and ${JSON.stringify(target)}. Resolve any duplicate before retrying.`,
  );
  expect(readFileSync(target, 'utf8')).toBe('replacement');
  expect(readFileSync(source)).toEqual(before);
});

it('rejects unsafe project names and linked folders without touching the source', () => {
  writeProject('../outside');
  writeTicket(source, 'A', '../outside');
  expect(() => cleanWorkspace(context, true)).toThrow('cannot be used as a ticket directory name');
  expect(() => cleanWorkspace(context, false)).toThrow('cannot be used as a ticket directory name');
  expect(existsSync(join(context.directory, 'outside'))).toBe(false);

  writeProject('core');
  writeTicket(source, 'A', 'core');
  symlinkSync(context.projectsDirectory, join(context.ticketsDirectory, 'core'), 'junction');
  expect(() => cleanWorkspace(context, true)).toThrow('symlink');
  expect(() => cleanWorkspace(context, false)).toThrow('symlink');
  expect(existsSync(source)).toBe(true);
});

it('preflights duplicate archive basenames before moving any tickets', () => {
  context.retention.tickets = { strategy: 'archive', directory: join(context.directory, 'archive') };
  mkdirSync(join(context.ticketsDirectory, 'core'));
  writeTicket(source, 'A', 'core', 'done');
  writeTicket(target, 'B', 'core', 'done');
  expect(() => cleanWorkspace(context, false)).toThrow('both target');
  expect(existsSync(source)).toBe(true);
  expect(existsSync(target)).toBe(true);
  expect(existsSync(context.retention.tickets.directory)).toBe(false);
});

it.each([true, false])('reserves pending archive and layout destinations together with grouping %s', grouped => {
  const archive = join(context.directory, 'archive');
  context.retention.tickets = { strategy: 'archive', directory: archive };
  context.groupTicketsByProject = grouped;
  const old = join(archive, grouped ? '' : 'core', 'A.md');
  mkdirSync(join(archive, 'core'), { recursive: true });
  writeTicket(old, 'OLD', 'core', 'cancelled');
  writeTicket(source, 'A', 'core', 'done');
  const other = join(context.ticketsDirectory, '0.md');
  writeTicket(other, '0', 'core', 'done');

  for (const dryRun of [true, false]) {
    expect(() => cleanWorkspace(context, dryRun)).toThrow('Tickets "A" and "OLD" both target');
    expect(existsSync(old)).toBe(true);
    expect(existsSync(source)).toBe(true);
    expect(existsSync(other)).toBe(true);
    expect(link).not.toHaveBeenCalled();
  }
});

it('archives identical filenames under distinct projects and rejects a later flattening collision', () => {
  const archive = join(context.directory, 'history');
  context.retention.tickets = { strategy: 'archive', directory: archive };
  const lab = { id: 'lab', title: 'Lab', status: 'active', identifiers: { prefix: 'LAB' }, createdAt };
  writeFileSync(join(context.projectsDirectory, 'lab.md'), `<!-- local-tickets-project\n${JSON.stringify(lab)}\n-->`);
  mkdirSync(join(context.ticketsDirectory, 'lab'));
  writeTicket(source, 'A', 'core', 'done');
  writeTicket(join(context.ticketsDirectory, 'lab', 'A.md'), 'B', 'lab', 'cancelled');

  context.groupTicketsByProject = false;
  expect(() => cleanWorkspace(context, false)).toThrow('both target');
  context.groupTicketsByProject = true;
  const preview = cleanWorkspace(context, true);
  expect(preview.moves).toEqual([]);
  expect(existsSync(archive)).toBe(false);
  expect(cleanWorkspace(context, false)).toEqual(preview);
  context.groupTicketsByProject = false;
  expect(() => cleanWorkspace(context, true)).toThrow('both target');
  expect(() => cleanWorkspace(context, false)).toThrow('both target');
  expect(existsSync(join(archive, 'core', 'A.md'))).toBe(true);
  expect(existsSync(join(archive, 'lab', 'A.md'))).toBe(true);
});

it('refuses linked archive folders and rolls back a failed archive move', () => {
  const archive = join(context.directory, 'archive');
  context.retention.tickets = { strategy: 'archive', directory: archive };
  mkdirSync(archive);
  const folder = join(archive, 'core');
  symlinkSync(context.projectsDirectory, folder, 'junction');
  writeTicket(source, 'A', 'core', 'done');
  expect(() => cleanWorkspace(context, true)).toThrow('symlink');
  expect(() => cleanWorkspace(context, false)).toThrow('symlink');
  expect(existsSync(join(context.projectsDirectory, 'A.md'))).toBe(false);
  unlinkSync(folder);

  unlink.mockImplementationOnce(() => { throw new Error('busy'); });
  expect(() => cleanWorkspace(context, false)).toThrow(/Could not archive ticket "A".*busy/u);
  expect(existsSync(source)).toBe(true);
  expect(existsSync(join(folder, 'A.md'))).toBe(false);
  expect(cleanWorkspace(context, false).actions).toHaveLength(1);
  expect(existsSync(join(folder, 'A.md'))).toBe(true);
});

it('moves preserved history even when archiving its project in the same cleanup', () => {
  context.retention.tickets = { strategy: 'preserve' };
  context.retention.projects = { strategy: 'archive', directory: join(context.directory, 'archive') };
  writeProject('core', true);
  writeTicket(source, 'A', 'core', 'done');
  const preview = cleanWorkspace(context, true);
  expect(preview.moves).toEqual([{ sourcePath: source, destination: target, id: 'A', project: 'core', archived: false }]);
  expect(cleanWorkspace(context, false)).toEqual(preview);
  expect(existsSync(target)).toBe(true);
  expect(existsSync(join(context.retention.projects.directory, 'core.md'))).toBe(true);
});

function writeProject(id: string, closed = false): void {
  const metadata = {
    id, title: 'Core', status: closed ? 'closed' : 'active', identifiers: {}, createdAt, closedAt: closed ? createdAt : undefined,
  };
  writeFileSync(join(context.projectsDirectory, 'core.md'), `<!-- local-tickets-project\n${JSON.stringify(metadata)}\n-->`);
}

function writeTicket(path: string, id: string, project: string, status = 'open'): void {
  const metadata = { id, project, title: id, status, priority: 2, blockedBy: [], createdAt };
  writeFileSync(path, `<!-- local-tickets\n${JSON.stringify(metadata)}\n-->`);
}
