import { chmodSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, jest } from '@jest/globals';

const rename = jest.fn<typeof renameSync>(renameSync);
const unlink = jest.fn<typeof unlinkSync>(unlinkSync);
jest.unstable_mockModule('node:fs', () => ({
  ...jest.requireActual<typeof import('node:fs')>('node:fs'),
  renameSync: rename,
  unlinkSync: unlink,
}));
const { loadProjectContext } = await import('../config/index.ts');
const { cleanWorkspace, loadWorkspaceFromContext } = await import('./index.ts');
const createdAt = '2026-12-20T20:00:00Z';

it.each(['first rewrite', 'second rewrite', 'final unlink'])('retries safely after a failed %s', failure => {
  const root = mkdtempSync(join(tmpdir(), 'local-tickets-retention-'));
  try {
    const work = join(root, 'work');
    const projects = join(work, 'projects');
    const tickets = join(work, 'tickets');
    mkdirSync(projects, { recursive: true });
    mkdirSync(tickets);
    writeFileSync(join(root, '.local-tickets'), JSON.stringify({
      schemaVersion: 1, directory: 'work', retention: { tickets: { strategy: 'delete' } },
    }));
    for (const id of ['core', 'lab']) {
      mkdirSync(join(tickets, id));
      const metadata = { id, title: id, status: 'active', identifiers: { prefix: id.toUpperCase() }, createdAt };
      writeFileSync(join(projects, id + '.md'), `<!-- local-tickets-project\n${JSON.stringify(metadata)}\n-->\n`);
    }
    const body = '\r\n\r\n# Keep A in the Markdown\r\n';
    for (const id of ['A', 'B', 'C']) {
      const metadata = {
        id, title: id, project: id === 'A' ? 'core' : 'lab', status: id === 'A' ? 'done' : 'open',
        priority: 1, blockedBy: id === 'A' ? [] : ['A'], createdAt, extra: 'keep',
      };
      writeFileSync(join(tickets, metadata.project, id + '.md'), `<!-- local-tickets\n${JSON.stringify(metadata)}\n-->${body}`);
    }
    const dependent = join(tickets, 'lab', 'B.md');
    chmodSync(dependent, 0o640);
    const originalMode = statSync(dependent).mode;
    if (failure === 'second rewrite') rename.mockImplementationOnce(renameSync);
    if (failure === 'final unlink') {
      unlink.mockImplementationOnce(() => { throw new Error('simulated failure'); });
    } else {
      rename.mockImplementationOnce(() => { throw new Error('simulated failure'); });
    }

    const context = loadProjectContext({ root });
    expect(() => cleanWorkspace(context, false)).toThrow(/Could not delete ticket "A".*simulated failure/u);
    const { graph } = loadWorkspaceFromContext(context);
    expect(graph.byId.has('A')).toBe(true);
    expect(graph.blocks.get('A')).toEqual(
      failure === 'first rewrite' ? ['B', 'C'] : failure === 'second rewrite' ? ['C'] : [],
    );
    expect(graph.readiness.get('C')).toEqual({ state: 'ready' });
    expect(cleanWorkspace(context, false).actions).toEqual([{ entity: 'ticket', id: 'A', strategy: 'delete' }]);
    expect(loadWorkspaceFromContext(context).graph.byId.has('A')).toBe(false);
    const rewritten = readFileSync(dependent, 'utf8');
    expect(rewritten.endsWith(body)).toBe(true);
    expect(rewritten).toContain('"extra": "keep"');
    expect(statSync(dependent).mode).toBe(originalMode);
  } finally {
    rename.mockReset().mockImplementation(renameSync);
    unlink.mockReset().mockImplementation(unlinkSync);
    rmSync(root, { recursive: true, force: true });
  }
});

it('leaves an archive move pending when the filesystem rejects rename', () => {
  const root = mkdtempSync(join(tmpdir(), 'local-tickets-retention-'));
  try {
    const work = join(root, 'work');
    mkdirSync(join(work, 'projects'), { recursive: true });
    mkdirSync(join(work, 'tickets'));
    writeFileSync(join(root, '.local-tickets'), JSON.stringify({
      schemaVersion: 1, directory: 'work', retention: { projects: { strategy: 'archive' } },
    }));
    const source = join(work, 'projects', 'custom.md');
    const metadata = {
      id: 'core', title: 'Core', status: 'closed', identifiers: { prefix: 'CORE' }, createdAt, closedAt: createdAt,
    };
    const document = `<!-- local-tickets-project\n${JSON.stringify(metadata)}\n-->\n\n# Core\n`;
    writeFileSync(source, document);
    rename.mockImplementationOnce(() => { throw new Error('EXDEV: cross-device link'); });

    const context = loadProjectContext({ root });
    expect(() => cleanWorkspace(context, false)).toThrow(/Could not archive project "core".*EXDEV/u);
    expect(readFileSync(source, 'utf8')).toBe(document);
    expect(loadWorkspaceFromContext(context).catalog.byId.get('core')?.archived).toBe(false);
    expect(cleanWorkspace(context, false).actions).toEqual([{ entity: 'project', id: 'core', strategy: 'archive' }]);
    expect(readFileSync(join(work, 'archive', 'projects', 'custom.md'), 'utf8')).toBe(document);
  } finally {
    rename.mockReset().mockImplementation(renameSync);
    rmSync(root, { recursive: true, force: true });
  }
});
