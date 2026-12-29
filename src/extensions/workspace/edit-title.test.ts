import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import type { ProjectContext } from '../config/index.ts';

const rename = jest.fn<typeof renameSync>(renameSync);
jest.unstable_mockModule('node:fs', () => ({
  ...jest.requireActual<typeof import('node:fs')>('node:fs'),
  renameSync: rename,
}));

const { loadProjectContext } = await import('../config/index.ts');
const { createTicket, editTicketTitle, TicketStatus } = await import('../tickets/index.ts');
const { createProject, editProjectTitle, transitionWorkspaceProject } = await import('./index.ts');
let root: string;
let context: ProjectContext;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'local-tickets-edit-'));
  mkdirSync(join(root, 'work', 'projects'), { recursive: true });
  mkdirSync(join(root, 'work', 'tickets'));
  writeFileSync(join(root, '.local-tickets'), '{"schemaVersion":1,"directory":"work","groupTicketsByProject":false}');
  context = loadProjectContext({ root });
  const createdAt = '2026-12-20T20:00:00Z';
  createProject(context, { id: 'core', createdAt });
  transitionWorkspaceProject(context, 'core', 'start');
  createTicket(context, {
    id: 'core', project: 'core', title: 'Old', status: TicketStatus.open, priority: 1, blockedBy: [], createdAt, body: '',
  });
});

afterEach(() => {
  rename.mockReset().mockImplementation(renameSync);
  rmSync(root, { recursive: true, force: true });
});

test.each([
  { directory: 'tickets', edit: editTicketTitle },
  { directory: 'projects', edit: editProjectTitle },
])('protects $directory on failed replacement or path escape', ({ directory, edit }) => {
  const folder = join(root, 'work', directory);
  const path = join(folder, 'core.md');
  const original = readFileSync(path);
  rename.mockImplementationOnce(() => { throw new Error('simulated rename failure'); });
  expect(() => edit(context, 'core', 'New')).toThrow('simulated rename failure');
  expect(readFileSync(path)).toEqual(original);
  expect(readdirSync(folder)).toEqual(['core.md']);

  const outside = join(root, 'outside');
  renameSync(folder, outside);
  symlinkSync(outside, folder, 'junction');
  expect(() => edit(context, 'core', 'New')).toThrow(/outside/u);
  expect(readFileSync(path)).toEqual(original);
});
