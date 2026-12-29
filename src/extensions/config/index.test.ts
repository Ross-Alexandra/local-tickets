import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { loadProjectContext } from './index.ts';

let fixture: string;
let root: string;

beforeEach(() => {
  fixture = realpathSync(mkdtempSync(join(tmpdir(), 'local-tickets-')));
  root = join(fixture, 'project');
  mkdirSync(root);
});

afterEach(() => {
  rmSync(fixture, { recursive: true, force: true });
});

function configure(fields: object = {}, directory = root): void {
  writeFileSync(join(directory, '.local-tickets'), JSON.stringify({
    schemaVersion: 1,
    directory: 'work',
    ...fields,
  }));
}

function git(cwd: string, ...args: string[]): void {
  execFileSync('git', args, { cwd, stdio: 'pipe' });
}

describe('project discovery', () => {
  it('finds the configuration at the root and from a nested directory', () => {
    configure({ directory: 'tracking' });
    const cwd = join(root, 'docs', 'notes');
    mkdirSync(cwd, { recursive: true });

    const expected = {
      root,
      directory: join(root, 'tracking'),
      ticketsDirectory: join(root, 'tracking', 'tickets'),
      groupTicketsByProject: true,
      projectsDirectory: join(root, 'tracking', 'projects'),
      retention: {
        tickets: { strategy: 'archive', directory: join(root, 'tracking', 'archive', 'tickets') },
        projects: { strategy: 'preserve' },
      },
    };

    expect(loadProjectContext({ cwd: root })).toEqual(expected);
    expect(loadProjectContext({ cwd })).toEqual(expected);
  });

  it.each([true, false])('resolves groupTicketsByProject set to %s', groupTicketsByProject => {
    configure({ groupTicketsByProject });
    expect(loadProjectContext({ root }).groupTicketsByProject).toBe(groupTicketsByProject);
  });

  it.each([null, 0, 'false'])('rejects non-boolean groupTicketsByProject value %j', groupTicketsByProject => {
    configure({ groupTicketsByProject });
    expect(() => loadProjectContext({ root })).toThrow('groupTicketsByProject must be a boolean');
  });

  it('finds parent configuration across Git boundaries and honors an explicit parent root', () => {
    git(root, 'init');
    configure();
    const embedded = join(root, 'embedded');
    mkdirSync(embedded);
    git(embedded, 'init');

    expect(loadProjectContext({ cwd: embedded }).root).toBe(root);

    configure({ directory: 'embedded-work' }, embedded);
    expect(loadProjectContext({ cwd: embedded }).directory).toBe(join(embedded, 'embedded-work'));
    expect(loadProjectContext({ cwd: embedded, root: '..' }).root).toBe(root);
    expect(loadProjectContext({ cwd: embedded, root }).directory).toBe(join(root, 'work'));
  });

  it('allows an explicit root without configuration or Git', () => {
    const nested = join(root, 'nested');
    mkdirSync(nested);
    configure();

    expect(loadProjectContext({ cwd: root, root: nested }).directory).toBe(join(nested, 'work'));
  });

  it('uses the current Git repository when neither repository is configured', () => {
    git(root, 'init');
    const embedded = join(root, 'embedded');
    const cwd = join(embedded, 'nested');
    mkdirSync(cwd, { recursive: true });
    git(embedded, 'init');

    expect(loadProjectContext({ cwd: root }).groupTicketsByProject).toBe(true);
    expect(loadProjectContext({ cwd: root }).retention).toEqual({
      tickets: { strategy: 'archive', directory: join(root, 'work', 'archive', 'tickets') },
      projects: { strategy: 'preserve' },
    });
    expect(loadProjectContext({ cwd: root }).directory).toBe(join(root, 'work'));
    expect(loadProjectContext({ cwd }).directory).toBe(join(embedded, 'work'));
  });

  it('uses the linked worktree root', () => {
    git(root, 'init');
    git(root, '-c', 'user.name=Test', '-c', 'user.email=test@example.test',
      '-c', 'commit.gpgSign=false', 'commit', '--allow-empty', '-m', 'Initial commit');

    const worktree = join(fixture, 'linked');
    git(root, 'worktree', 'add', '--detach', worktree);
    const cwd = join(worktree, 'nested');
    mkdirSync(cwd);

    expect(loadProjectContext({ cwd }).root).toBe(worktree);
  });

  it('reports a missing project root with guidance', () => {
    expect(() => loadProjectContext({ cwd: root })).toThrow(/Cannot determine.*Pass --root/u);
  });

  it('rejects an invalid explicit root even when ambient configuration exists', () => {
    configure();

    expect(() => loadProjectContext({ cwd: root, root: 'missing' }))
      .toThrow(/--root .*missing.*accessible directory/u);
  });

  it('reports an invalid nearer config instead of falling back to a parent or Git', () => {
    git(root, 'init');
    configure();
    const cwd = join(root, 'nested');
    mkdirSync(cwd);
    const config = join(cwd, '.local-tickets');
    writeFileSync(config, '{');

    expect(() => loadProjectContext({ cwd })).toThrow(config);
  });
});

describe('workspace configuration', () => {
  it.each([
    { schemaVersion: '1' },
    { schemaVersion: 2 },
    { directory: undefined },
    { directory: 1 },
    { retention: null },
    { retention: { projects: [] } },
  ])('rejects malformed fields in %j', fields => {
    configure(fields);

    expect(() => loadProjectContext({ root })).toThrow(/Invalid configuration at .*\.local-tickets/u);
  });

  it.each(['', '.', '..', '../escape', 'work/../other', 'nested/work', '/absolute', 'C:/absolute', 'C:work'])(
    'rejects invalid workspace path %j',
    directory => {
      configure({ directory });

      expect(() => loadProjectContext({ root })).toThrow(/directory must/u);
    },
  );

  it('rejects a workspace symlink outside the project', () => {
    symlinkSync(fixture, join(root, 'work'), 'dir');
    configure();

    expect(() => loadProjectContext({ root })).toThrow('directory must resolve beneath the project root');
  });

  it.each(['tickets', 'projects'])('names the %s archive field and retains the rule failure', entity => {
    configure({ retention: { [entity]: { strategy: 'archive', directory: '/absolute' } } });

    expect(() => loadProjectContext({ root })).toThrow(expect.objectContaining({
      message: expect.stringContaining(`retention.${entity}.directory must be a non-empty relative path.`),
      cause: expect.objectContaining({
        cause: expect.objectContaining({
          name: 'PathValidationError',
          reason: 'invalid-relative-path',
        }),
      }),
    }));
  });

  it('preserves a filesystem failure without translating it into a path validation error', () => {
    const workspace = join(root, 'work');
    mkdirSync(workspace);
    const archive = join(workspace, 'archive-link');
    symlinkSync(join(workspace, 'missing'), archive, 'dir');
    configure({ retention: { projects: { strategy: 'archive', directory: 'archive-link' } } });

    expect(() => loadProjectContext({ root })).toThrow(expect.objectContaining({
      cause: expect.objectContaining({ code: 'ENOENT', path: archive }),
    }));
  });

  it('validates independent policies and resolves archive paths without reading documents', () => {
    const workspace = join(root, 'work');
    mkdirSync(join(workspace, 'tickets'), { recursive: true });
    writeFileSync(join(workspace, 'tickets', 'invalid.md'), 'Invalid ticket');

    configure({
      retention: {
        tickets: { strategy: 'archive', directory: 'history/tickets' },
        projects: { strategy: 'delete' },
      },
    });

    expect(loadProjectContext({ root }).retention).toEqual({
      tickets: { strategy: 'archive', directory: join(workspace, 'history', 'tickets') },
      projects: { strategy: 'delete' },
    });
  });

  it.each(['tickets', 'projects'])('defaults archive paths for %s', entity => {
    configure({ retention: { [entity]: { strategy: 'archive' } } });

    expect(loadProjectContext({ root }).retention).toEqual({
      tickets: { strategy: 'archive', directory: join(root, 'work', 'archive', 'tickets') },
      projects: { strategy: 'preserve' },
      [entity]: { strategy: 'archive', directory: join(root, 'work', 'archive', entity) },
    });
  });

  it.each([
    {},
    { strategy: 'unknown' },
    { strategy: 'delete', directory: 'history' },
    { strategy: 'preserve', directory: 'history' },
    { strategy: 'archive', directory: null },
    { strategy: 'archive', directory: '/absolute' },
    { strategy: 'archive', directory: 'C:archive' },
    { strategy: 'archive', directory: '..' },
    { strategy: 'archive', directory: '.' },
    { strategy: 'archive', directory: 'tickets/archived' },
    { strategy: 'archive', directory: 'projects' },
  ])('rejects invalid retention policy %j', policy => {
    configure({ retention: { tickets: policy } });

    expect(() => loadProjectContext({ root })).toThrow(/retention\.tickets\./u);
  });

  it.each(['outside', 'active'])('rejects archive paths through %s symlinks', target => {
    const workspace = join(root, 'work');
    const projects = join(workspace, 'projects');
    mkdirSync(projects, { recursive: true });
    symlinkSync(target === 'outside' ? root : projects, join(workspace, 'history'), 'dir');
    configure({ retention: { tickets: { strategy: 'archive', directory: 'history/future' } } });

    expect(() => loadProjectContext({ root })).toThrow(/retention\.tickets\.directory/u);
  });

  it('rejects an archive ancestor of a symlinked active directory', () => {
    const workspace = join(root, 'work');
    const archive = join(workspace, 'archive');
    const projects = join(archive, 'active-projects');
    mkdirSync(projects, { recursive: true });
    symlinkSync(projects, join(workspace, 'projects'), 'dir');
    configure({ retention: { tickets: { strategy: 'archive', directory: 'archive' } } });

    expect(() => loadProjectContext({ root })).toThrow(/must not overlap/u);
  });

  it.each(['history', 'history/projects'])('rejects overlapping archives at %s', directory => {
    configure({
      retention: { tickets: { strategy: 'archive', directory: 'history' }, projects: { strategy: 'archive', directory } },
    });
    expect(() => loadProjectContext({ root })).toThrow(/retention.tickets.directory and retention.projects.directory must not overlap/u);
  });
});
