import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process, { execPath } from 'node:process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { parseDocumentMetadata } from './extensions/documents/index.ts';

const require = createRequire(import.meta.url);
const repo = fileURLToPath(new URL('..', import.meta.url));
let directory: string;
let entry: string;
const createdAt = '2026-12-20T20:00:00Z';

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), 'local-tickets-test-'));
  const output = join(directory, 'dist');
  entry = join(output, 'cli.js');
  copyFileSync(join(repo, 'package.json'), join(directory, 'package.json'));

  execFileSync(
    execPath,
    [require.resolve('typescript/bin/tsc'), '-p', 'tsconfig.build.json', '--outDir', output],
    { cwd: repo, timeout: 30_000 },
  );
  execFileSync(execPath, ['scripts/finish-build.mjs', output], { cwd: repo });
}, 35_000);

afterAll(() => {
  if (directory) rmSync(directory, { recursive: true, force: true });
});

test('completion prints a standalone Bash script outside a workspace', () => {
  expect(runCli(['help', 'completion'], directory).stdout).toContain('Usage: local-tickets completion bash');
  const result = runCli(['completion', 'bash'], directory);
  expect(result).toMatchObject({ status: 0, stderr: '' });
  const output = execFileSync('bash', ['--noprofile', '--norc', '-c', result.stdout + 'complete -p ./work/lt'], {
    encoding: 'utf8',
  });
  expect(output).toBe('complete -F _local_tickets_complete ./work/lt\n');
});

test.each([[], ['fish'], ['bash', 'extra']])('completion rejects invalid shell arguments %#', (...args) => {
  expect(runCli(['completion', ...args], directory)).toMatchObject({
    status: 1, stdout: '', stderr: expect.stringContaining('Usage: local-tickets completion bash'),
  });
});

test('the emitted CLI prints help and version', () => {
  const help = spawnSync(execPath, [entry], { encoding: 'utf8' });
  expect(help).toMatchObject({ status: 0, stderr: '', stdout: expect.stringContaining('Usage:') });

  const version = spawnSync(execPath, [entry, 'version'], { encoding: 'utf8' });
  expect(version).toMatchObject({ status: 0, stderr: '', stdout: expect.stringMatching(/^\d+\.\d+\.\d+\n$/) });
});

test.each(['missing', '--root'])('the emitted CLI reports %s as a usage error', (arg) => {
  const result = spawnSync(execPath, [entry, arg], { encoding: 'utf8' });
  expect(result).toMatchObject({ status: 1, stdout: '', stderr: expect.stringContaining('--help') });
});

test('the emitted CLI maps an unexpected failure to TypeScript', () => {
  writeFileSync(join(directory, 'package.json'), '{"type":"module"}');
  try {
    const result = spawnSync(execPath, ['--enable-source-maps', entry, 'version'], { encoding: 'utf8' });
    expect(result).toMatchObject({ status: 1, stderr: expect.stringMatching(/src[/\\]commands[/\\]version[/\\]index\.ts:\d+/) });
  } finally {
    copyFileSync(join(repo, 'package.json'), join(directory, 'package.json'));
  }
});

test('creates and reuses the sole project directory and continues numbering across archived history', () => {
  const root = makeMutationWorkspace();
  writeProject(root, 'core');
  const tickets = join(root, 'work', 'tickets', 'core');
  expect(runCli(['ticket', 'add', 'First'], root).status).toBe(0);
  expect(runCli(['ticket', 'cancel', 'CORE-0001'], root).status).toBe(0);
  expect(existsSync(join(root, 'work', 'archive', 'tickets', 'core', 'CORE-0001.md'))).toBe(true);
  expect(runCli(['ticket', 'add', 'Second'], root).status).toBe(0);
  expect(runCli(['ticket', 'add', 'Third'], root).status).toBe(0);
  expect(readdirSync(tickets).sort()).toEqual(['CORE-0002.md', 'CORE-0003.md']);
});

test('mixes project directories and flat tickets across configuration changes', () => {
  const root = makeMutationWorkspace();
  const config = join(root, '.local-tickets');
  const work = join(root, 'tracking');
  const tickets = join(work, 'tickets');
  const run = (...args: string[]) => execFileSync(execPath, [entry, ...args], { cwd: root, encoding: 'utf8' });
  writeProject(root, 'core', { default: true });
  writeProject(root, 'lab');
  renameSync(join(root, 'work'), work);
  const settings = { schemaVersion: 1, directory: 'tracking', retention: { tickets: { strategy: 'preserve' } } };
  const flat = JSON.stringify({ ...settings, groupTicketsByProject: false });
  writeFileSync(config, flat);
  run('ticket', 'add', 'First');
  expect(existsSync(join(tickets, 'CORE-0001.md'))).toBe(true);

  const grouped = JSON.stringify({ ...settings, groupTicketsByProject: true });
  writeFileSync(config, grouped);
  run('ticket', 'add', 'Second');
  run('ticket', 'add', 'Dependent', '--project', 'lab', '--id', 'EXPERIMENT');
  const second = join(tickets, 'core', 'CORE-0002.md');
  expect(existsSync(second)).toBe(true);
  expect(existsSync(join(tickets, 'lab', 'EXPERIMENT.md'))).toBe(true);
  run('ticket', 'block', 'EXPERIMENT', '--on', 'CORE-0002');
  run('init', '--embedded', '.');
  run('init', '--embedded', '.');
  expect(readFileSync(config, 'utf8')).toBe(grouped);
  expect(run('ticket', 'list', '--blocked')).toContain('EXPERIMENT');

  const views = [['ticket', 'list'], ['ticket', 'next'], ['ticket', 'show', 'EXPERIMENT'], ['validate']];
  const before = views.map(args => run(...args, '--json'));
  writeFileSync(config, flat);
  expect(views.map(args => run(...args, '--json'))).toEqual(before);
  run('ticket', 'add', 'Third');
  expect(existsSync(join(tickets, 'CORE-0003.md'))).toBe(true);
  expect(runCli(['ticket', 'add', 'Duplicate', '--id', 'EXPERIMENT'], root).stderr).toContain('Duplicate ticket ID');
  run('edit-title', 'ticket', 'CORE-0002', 'Changed');
  run('ticket', 'start', 'CORE-0002');
  run('ticket', 'done', 'CORE-0002');
  expect(readFileSync(second, 'utf8')).toContain('# Changed');
  expect(run('ticket', 'next', '--project', 'lab')).toContain('EXPERIMENT');

  const copy = join(tickets, 'copy.md');
  copyFileSync(second, copy);
  const duplicate = runCli(['validate'], root);
  expect(duplicate.status).toBe(1);
  expect(duplicate.stderr).toContain(JSON.stringify(second));
  expect(duplicate.stderr).toContain(JSON.stringify(copy));
}, 15000);

test('validates newly visible project directories before project creation', () => {
  const root = makeMutationWorkspace();
  writeProject(root, 'core');
  writeTicket(root, 'core', 'A');
  const tickets = join(root, 'work', 'tickets');
  mkdirSync(join(tickets, 'lab'));
  const path = join(tickets, 'lab', 'A.md');
  renameSync(join(tickets, 'A.md'), path);
  expect(runCli(['validate'], root).status).toBe(0);
  const result = runCli(['project', 'add', 'lab'], root);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(JSON.stringify(path));
  expect(result.stderr).toContain('belongs to project "core" but its directory requires project "lab"');
  expect(existsSync(join(root, 'work', 'projects', 'lab.md'))).toBe(false);
});

describe('release acceptance through the generated launcher', () => {
  test.each(['empty repository', 'repository backlog'])('runs the workflow in a disposable %s', source => {
    const root = mkdtempSync(join(directory, 'acceptance-'));
    const work = join(root, 'work');
    symlinkSync(join(directory, 'dist'), join(root, 'dist'), 'dir');
    if (source === 'repository backlog') {
      cpSync(join(repo, 'work'), work, { recursive: true });
      copyFileSync(join(repo, '.local-tickets'), join(root, '.local-tickets'));
    }

    const init = runCli(['--root', root, 'init', '--embedded', '.'], root);
    expect(init).toMatchObject({ status: 0, stderr: '' });
    expect(init.stdout).toContain(source === 'repository backlog' ? 'Workspace is up to date.' : 'Initialized workspace.');

    const run = (...args: string[]) => execFileSync('./work/lt', args, { cwd: root, encoding: 'utf8' });
    const json = (...args: string[]): unknown => JSON.parse(run(...args, '--json'));
    expect(json('validate')).toMatchObject({ valid: true, pendingRetention: [] });
    expect(json('ticket', 'add', 'Consumer', '--id', 'ACCEPT-CONSUMER')).toMatchObject({
      project: source === 'repository backlog' ? 'tickets' : 'main',
    });

    expect(json('project', 'add', 'acceptance')).toMatchObject({ status: 'planned' });
    expect(json('project', 'start', 'acceptance')).toMatchObject({ status: 'active' });
    const id = 'ACCEPTANCE-0001';
    expect(json('ticket', 'add', 'Prerequisite', '--project', 'acceptance')).toMatchObject({ id });
    run('ticket', 'block', 'ACCEPT-CONSUMER', '--on', id);
    expect(json('ticket', 'next', '--project', 'acceptance')).toMatchObject({ id });
    expect(json('ticket', 'list', '--blocked', '--status', 'open')).toContainEqual(
      expect.objectContaining({ id: 'ACCEPT-CONSUMER', blockedBy: [id] }),
    );
    for (const format of ['terminal', 'ascii', 'mermaid']) {
      expect(run('ticket', 'graph', '--format', format)).toContain(id);
    }
    const graph: unknown = JSON.parse(run('ticket', 'graph', '--format', 'json'));
    expect(graph).toMatchObject({ edges: expect.arrayContaining([{ from: id, to: 'ACCEPT-CONSUMER' }]) });

    run('ticket', 'start', id);
    run('ticket', 'done', id);
    expect(json('ticket', 'list', '--ready')).toContainEqual(expect.objectContaining({ id: 'ACCEPT-CONSUMER' }));
    run('project', 'close', 'acceptance');
    expect(json('project', 'list')).not.toContainEqual(expect.objectContaining({ id: 'acceptance' }));
    expect(json('project', 'reopen', 'acceptance')).toMatchObject({ status: 'active' });

    // Return the prerequisite to regular storage before switching from archive to delete.
    renameSync(join(work, 'archive', 'tickets', 'acceptance', id + '.md'), join(work, 'tickets', 'acceptance', id + '.md'));
    configureRetention(root, { tickets: { strategy: 'delete' }, projects: { strategy: 'archive' } });
    run('clean');
    expect(json('ticket', 'show', 'ACCEPT-CONSUMER')).toMatchObject({ blockedBy: [] });
    run('project', 'close', 'acceptance');
    expect(json('project', 'show', 'acceptance')).toMatchObject({ archived: true, status: 'closed' });
    expect(json('validate')).toMatchObject({ valid: true, pendingRetention: [] });
  }, 30_000);

  test('allocates independent numeric and alphanumeric IDs through the CLI', () => {
    const root = makeMutationWorkspace();
    writeProject(root, 'numbers', { identifiers: { prefix: 'NUM', strategy: 'numeric', length: 5 } });
    writeProject(root, 'codes', { identifiers: { prefix: 'CODE', strategy: 'alphanumeric', length: 7 } });

    const add = (project: string) => runCli(['ticket', 'add', 'Example', '--project', project], root);
    expect(add('numbers').stdout).toMatch(/^NUM-[0-9]{5} /u);
    expect(add('codes').stdout).toMatch(/^CODE-[0-9A-HJKMNP-TV-Z]{7} /u);
  });
});

describe('read-only workspace commands', () => {
  const body = '\n\n# Body heading\n\nKeep the Markdown **as written**.\n';
  let root: string;
  let nested: string;

  beforeAll(() => {
    root = join(directory, 'workspace');
    nested = join(root, 'src', 'nested');
    mkdirSync(nested, { recursive: true });
    makeWorkspace(root);

    writeProject(root, 'core', { default: true, priorityAdjustment: -3 });
    writeProject(root, 'lab', { priorityAdjustment: -6 });
    writeProject(root, 'future', { status: 'planned', priorityAdjustment: -10 });
    writeProject(root, 'history', { status: 'closed', closedAt: createdAt });

    writeTicket(root, 'lab', 'LAB-WIN', { priority: 4 });
    writeTicket(root, 'lab', 'LAB-DONE', { status: 'done' });
    writeTicket(root, 'lab', 'LAB-CANCELLED', { status: 'cancelled' });
    writeTicket(root, 'core', 'CORE-DOING', { status: 'doing' });
    writeTicket(root, 'core', 'CORE-WAIT', { blockedBy: ['LAB-DONE', 'LAB-CANCELLED'] });
    writeTicket(root, 'core', 'CORE-LATER', { priority: 2, createdAt: '2026-12-20T20:00:01Z' });
    writeTicket(root, 'core', 'CORE-B', { priority: 2, createdAt: '2026-12-20T19:00:00-01:00' });
    writeTicket(root, 'core', 'CORE-A', { title: 'Metadata title', priority: 2, blockedBy: ['LAB-DONE'] }, body);
    writeTicket(root, 'future', 'FUTURE-READY');
    writeTicket(root, 'history', 'HISTORY-DONE', { status: 'done' });
  });

  test('shows global options and registered commands outside a workspace', () => {
    const result = runCli(['--help'], directory);
    expect(result).toMatchObject({ status: 0, stderr: '' });
    expect(result.stdout).toContain('Options:\n  -h, --help       Show this help\n'
      + '  -v, --version    Show the installed version\n      --root PATH  Set the project root\n');
    expect(result.stdout).toMatch(/Commands:[\s\S]*validate +Validate the workspace[\s\S]*ticket +Work with tickets/);
  });

  test.each([
    ['ticket', '--help'],
    ['ticket', '-h'],
    ['help', 'ticket'],
  ])('shows the ticket group and its subcommands for %j %j', (...args) => {
    const result = runCli(args, directory);
    expect(result).toEqual({
      status: 0,
      stdout: expect.stringMatching(/^Usage: local-tickets ticket <command>[\s\S]*\nCommands:\n/),
      stderr: '',
    });
    for (const name of ['show', 'list', 'next', 'graph', 'add', 'start', 'done', 'cancel', 'reopen', 'priority', 'block', 'unblock']) {
      expect(result.stdout).toMatch(new RegExp(`^  ${name} +\\S`, 'm'));
    }
  });

  test('reports unknown ticket subcommands outside a workspace', () => {
    expect(runCli(['ticket', 'missing'], directory)).toEqual({
      status: 1,
      stdout: '',
      stderr: 'local-tickets: Unknown ticket subcommand "missing".\nRun local-tickets ticket --help for usage.\n',
    });
    expect(runCli(['ticket', 'missing', '--help'], directory)).toEqual(runCli(['ticket', 'missing'], directory));
  });

  test.each([
    ['ticket', 'next', '--help'],
    ['--help', 'ticket', 'next'],
    ['help', 'ticket', 'next'],
  ])('shows the next command path and options for %j %j %j', (...args) => {
    expect(runCli(args, directory)).toEqual({
      status: 0,
      stdout: expect.stringMatching(/^Usage: local-tickets ticket next \[--project ID\] \[--json\][\s\S]*Options:\n {2}--project ID[^\n]*\n {2}--json /),
      stderr: '',
    });
  });

  test('shows the list command options when invoked with the short help flag', () => {
    const result = runCli(['ticket', 'list', '-h'], directory);
    expect(result).toMatchObject({ status: 0, stderr: '' });
    expect(result.stdout).toMatch(/^Usage: local-tickets ticket list \[options\]/);
    expect(result.stdout).toMatch(
      /Options:\n {2}--ready +[^\n]+\n {2}--blocked +[^\n]+\n {2}--doing +[^\n]+\n {2}--status STATE +[^\n]+\n {2}--project ID +[^\n]+\n {2}--json +Print a JSON array\n$/,
    );
  });

  test('shows the validation command options outside a workspace', () => {
    expect(runCli(['validate', '--help'], directory)).toEqual({
      status: 0,
      stdout: 'Usage: local-tickets validate [--json]\n\nValidate the workspace\n\n'
        + 'Options:\n  --json  Print a validation summary as JSON\n',
      stderr: '',
    });
  });

  test('shows command help when an operand precedes the flag', () => {
    expect(runCli(['ticket', 'show', 'MISSING', '--help'], directory)).toEqual({
      status: 0,
      stdout: expect.stringContaining('Usage: local-tickets ticket show <id> [--json]'),
      stderr: '',
    });
  });

  test('passes a help flag after the option terminator as a literal operand', () => {
    expect(runCli(['ticket', 'show', '--', '-h'], root)).toEqual({
      status: 1,
      stdout: '',
      stderr: 'local-tickets: Unknown ticket "-h".\n',
    });
  });

  test('validates and selects the same ticket from root, nested, and explicit roots', () => {
    const nextArgs = ['ticket', 'next', '--json'];
    const expectedNext = {
      status: 0,
      stdout: JSON.stringify({
        id: 'LAB-WIN',
        title: 'LAB-WIN',
        project: 'lab',
        status: 'open',
        priority: 4,
        priorityAdjustment: -6,
        effectivePriority: -2,
        createdAt,
        readiness: { state: 'ready' },
        blockedBy: [],
        blocks: [],
      }) + '\n',
      stderr: '',
    };

    expect(runCli(nextArgs, root)).toEqual(expectedNext);
    expect(runCli(nextArgs, nested)).toEqual(expectedNext);
    expect(runCli(['--root', root, ...nextArgs], directory)).toEqual(expectedNext);

    const expectedValidation = {
      status: 0,
      stdout: JSON.stringify({
        valid: true, projects: 4, tickets: 10,
        pendingRetention: ['HISTORY-DONE', 'LAB-CANCELLED', 'LAB-DONE'].map(id => ({ entity: 'ticket', id, strategy: 'archive' })),
      }) + '\n',
      stderr: '',
    };
    expect(runCli(['validate', '--json'], root)).toEqual(expectedValidation);
    expect(runCli(['validate', '--json'], nested)).toEqual(expectedValidation);
  });

  test('breaks priority ties by creation instant and then ID', () => {
    const next = runCli(['ticket', 'next', '--project', 'core', '--json'], root);
    expect(next).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(next.stdout)).toMatchObject({ id: 'CORE-A' });

    const list = runCli(['ticket', 'list', '--project', 'core', '--status', 'open', '--ready', '--json'], nested);
    expect(list).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(list.stdout)).toEqual([
      expect.objectContaining({ id: 'CORE-A' }),
      expect.objectContaining({ id: 'CORE-B' }),
      expect.objectContaining({ id: 'CORE-LATER' }),
    ]);
  });

  test.each([
    { filters: [], ids: ['CORE-DOING', 'CORE-WAIT', 'LAB-WIN', 'CORE-A', 'CORE-B', 'CORE-LATER'] },
    { filters: ['--blocked', '--status', 'open'], ids: ['CORE-WAIT'] },
    { filters: ['--doing', '--status', 'doing'], ids: ['CORE-DOING'] },
    { filters: ['--status', 'done'], ids: ['LAB-DONE'] },
    { filters: ['--status', 'cancelled'], ids: ['LAB-CANCELLED'] },
    { filters: ['--status', 'done', '--project', 'history'], ids: ['HISTORY-DONE'] },
    { filters: ['--ready', '--project', 'future'], ids: ['FUTURE-READY'] },
    { filters: ['--ready', '--blocked'], ids: [] },
    { filters: ['--doing', '--status', 'open'], ids: [] },
  ])('composes list filters $filters', ({ filters, ids }) => {
    const result = runCli(['ticket', 'list', '--json', ...filters], root);
    expect(result).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(result.stdout)).toEqual(ids.map(id => expect.objectContaining({ id })));
  });

  test('exposes both directions of dependencies and the original body', () => {
    const result = runCli(['ticket', 'show', 'CORE-A', '--json'], nested);
    expect(result).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(result.stdout)).toEqual({
      id: 'CORE-A',
      title: 'Metadata title',
      project: 'core',
      status: 'open',
      priority: 2,
      priorityAdjustment: -3,
      effectivePriority: -1,
      createdAt,
      readiness: { state: 'ready' },
      blockedBy: ['LAB-DONE'],
      blocks: [],
      body,
    });

    const blocker = runCli(['ticket', 'show', 'LAB-DONE', '--json'], root);
    expect(blocker).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(blocker.stdout)).toMatchObject({
      status: 'done',
      blocks: ['CORE-A', 'CORE-WAIT'],
    });

    const blocked = runCli(['ticket', 'list', '--blocked', '--json'], root);
    expect(blocked).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(blocked.stdout)).toEqual([expect.objectContaining({
      id: 'CORE-WAIT',
      blockedBy: ['LAB-CANCELLED', 'LAB-DONE'],
      readiness: { state: 'blocked', unsatisfiedDependencies: ['LAB-CANCELLED'] },
    })]);
  });

  test('prints human-readable project and priority fields', () => {
    const line = 'CORE-A  Metadata title  (core, ready, priority 2, adjustment -3, effective -1)\n';
    expect(runCli(['ticket', 'next', '--project', 'core'], root)).toEqual({ status: 0, stdout: line, stderr: '' });
    expect(runCli(['ticket', 'list', '--ready'], root).stdout).toContain(line);
    expect(runCli(['ticket', 'show', 'CORE-A'], root).stdout).toEqual(
      `${line}Blocked by LAB-DONE\n\n${body}`,
    );
  });

  test('reports no ready ticket even when a scoped project has terminal history', () => {
    const args = ['ticket', 'next', '--project', 'history'];
    expect(runCli(args, root)).toEqual({ status: 2, stdout: 'No ready tickets.\n', stderr: '' });
    expect(runCli([...args, '--json'], root)).toEqual({ status: 2, stdout: 'null\n', stderr: '' });
  });

  test('shows graph options without a workspace', () => {
    expect(runCli(['ticket', 'graph', '--help'], directory)).toEqual({
      status: 0,
      stderr: '',
      stdout: expect.stringContaining('--format FORMAT  Output as terminal, ascii, mermaid, json (default: terminal on TTY, mermaid otherwise)'),
    });
  });

  test('prints empty graphs in both formats', () => {
    const empty = join(directory, 'empty-graph');
    makeWorkspace(empty);
    writeProject(empty, 'core');
    expect(runCli(['ticket', 'graph', '--format', 'terminal'], empty)).toEqual({
      status: 0, stderr: '', stdout: 'No tickets.\n',
    });
    expect(runCli(['ticket', 'graph'], empty)).toEqual({ status: 0, stderr: '', stdout: 'flowchart LR\n' });
    expect(runCli(['ticket', 'graph', '--format', 'json'], empty)).toEqual({
      status: 0, stderr: '', stdout: '{"nodes":[],"edges":[]}\n',
    });
  });

  test('defaults to a tree only on a terminal and honors explicit formats', () => {
    const workspace = join(directory, 'terminal-graph');
    makeWorkspace(workspace);
    writeProject(workspace, 'core');
    writeTicket(workspace, 'core', 'A', { title: 'Set up' });
    writeTicket(workspace, 'core', 'B', { title: 'Build', blockedBy: ['A'] });

    // Child process output is piped for capture. Simulate a terminal before loading the CLI.
    const tty = 'data:text/javascript,process.stdout.isTTY=true';
    const interactive = (args: string[]) => execFileSync(execPath, ['--import', tty, entry, 'ticket', 'graph', ...args], {
      cwd: workspace, encoding: 'utf8',
    });

    const tree = interactive([]);
    expect(tree).toBe([
      '2 tickets | 1 dependency | 1 project',
      '',
      '◆ A  Set up',
      '└── ○ B  Build',
      '',
      '◆ ready  ○ blocked  ● doing  ✓ done  × cancelled  ↪ already shown',
      '',
    ].join('\n'));
    expect(runCli(['ticket', 'graph', '--format', 'terminal'], workspace)).toEqual({
      status: 0, stderr: '', stdout: tree,
    });
    expect(runCli(['ticket', 'graph'], workspace).stdout).toBe(interactive(['--format', 'mermaid']));
    expect(interactive(['--format', 'ascii'])).toContain('[R] A  Set up\n\\-- [B] B  Build\n');
    expect(interactive(['--format', 'json'])).toBe(runCli(['ticket', 'graph', '--format', 'json'], workspace).stdout);
  });

  test('renders all states, literal titles, isolated tickets and sorted cross-project edges', () => {
    const workspace = join(directory, 'branching-graph');
    makeWorkspace(workspace);
    writeProject(workspace, 'core', { priorityAdjustment: -1 });
    writeProject(workspace, 'lab');
    const title = 'Say "hi" [x] & <b> #35; %%\n --> end';
    writeTicket(workspace, 'core', 'A', { title, priority: 2 });
    writeTicket(workspace, 'lab', 'B', { blockedBy: ['E', 'F', 'A'] });
    writeTicket(workspace, 'lab', 'C', { blockedBy: ['A'] });
    writeTicket(workspace, 'lab', 'D', { status: 'doing' });
    writeTicket(workspace, 'lab', 'E', { status: 'cancelled' });
    writeTicket(workspace, 'lab', 'F', { status: 'done' });

    const mermaid = runCli(['ticket', 'graph'], workspace);
    expect(mermaid).toEqual({
      status: 0,
      stderr: '',
      stdout: `flowchart LR
  n0["A: Say #34;hi#34; #91;x#93; #38; #60;b#62; #35;35; #37;#37; --#62; end<br/>core | READY | Priority 2 | Effective 1"]:::ready
  n1["B: B<br/>lab | BLOCKED | Priority 0 | Effective 0"]:::blocked
  n2["C: C<br/>lab | BLOCKED | Priority 0 | Effective 0"]:::blocked
  n3["D: D<br/>lab | DOING | Priority 0 | Effective 0"]:::doing
  n4["E: E<br/>lab | CANCELLED | Priority 0 | Effective 0"]:::cancelled
  n5["F: F<br/>lab | DONE | Priority 0 | Effective 0"]:::done
  n0 --> n1
  n0 --> n2
  n4 --> n1
  n5 --> n1
  classDef ready fill:#dcfce7,stroke:#15803d,stroke-width:2px,color:#17212b
  classDef blocked fill:#fef3c7,stroke:#92400e,stroke-dasharray:6 3,color:#17212b
  classDef doing fill:#dbeafe,stroke:#1d4ed8,stroke-width:4px,color:#17212b
  classDef done fill:#e4eee8,stroke:#52705c,stroke-width:1px,color:#17212b
  classDef cancelled fill:#e5e7eb,stroke:#4b5563,stroke-dasharray:2 3,color:#17212b
`,
    });

    const json = runCli(['ticket', 'graph', '--format', 'json'], workspace);
    expect(json).toMatchObject({ status: 0, stderr: '' });
    const { nodes, edges } = JSON.parse(json.stdout) as { nodes: unknown[]; edges: unknown[] };
    expect(nodes).toMatchObject([
      { id: 'A', title, project: 'core', priority: 2, priorityAdjustment: -1, effectivePriority: 1, blocks: ['B', 'C'] },
      { id: 'B', status: 'open', readiness: { state: 'blocked', unsatisfiedDependencies: ['A', 'E'] } },
      { id: 'C' }, { id: 'D' }, { id: 'E' }, { id: 'F' },
    ]);
    expect(edges).toEqual([
      { from: 'A', to: 'B' }, { from: 'A', to: 'C' }, { from: 'E', to: 'B' }, { from: 'F', to: 'B' },
    ]);

    writeTicket(workspace, 'lab', 'B', { blockedBy: ['A', 'F', 'E'] });
    expect(runCli(['ticket', 'graph', '--format', 'mermaid'], workspace)).toEqual(mermaid);
    expect(runCli(['ticket', 'graph', '--format', 'json'], workspace)).toEqual(json);
  });

  test.each([
    { args: ['ticket', 'graph', '--format', 'dot'], message: '--format must be one of terminal, ascii, mermaid, json' },
    { args: ['ticket', 'graph', '--format'], message: '--format' },
    { args: ['ticket', 'graph', 'extra'], message: 'takes no positional arguments' },
    { args: ['ticket', 'list', '--status', 'bogus'], message: '--status must be' },
    { args: ['ticket', 'next', '--project='], message: '--project requires' },
    { args: ['ticket', 'list', '--project'], message: '--project' },
    { args: ['ticket', 'show'], message: 'requires exactly one' },
    { args: ['ticket', 'next', '--unexpected'], message: '--unexpected' },
    { args: ['validate', 'extra'], message: 'takes no positional arguments' },
  ])('rejects malformed arguments $args before loading a workspace', ({ args, message }) => {
    expect(runCli(args, directory)).toEqual({
      status: 1,
      stdout: '',
      stderr: expect.stringContaining(message),
    });
  });

  test('distinguishes unknown IDs from empty results', () => {
    expect(runCli(['ticket', 'next', '--project', 'missing', '--json'], root)).toEqual({
      status: 1,
      stdout: '',
      stderr: expect.stringContaining('Unknown --project "missing"'),
    });
    expect(runCli(['ticket', 'show', 'MISSING', '--json'], root)).toEqual({
      status: 1,
      stdout: '',
      stderr: 'local-tickets: Unknown ticket "MISSING".\n',
    });
  });

  test('rejects an invalid graph even when a query only selects another project', () => {
    const invalidRoot = join(directory, 'invalid-workspace');
    makeWorkspace(invalidRoot);
    writeProject(invalidRoot, 'core');
    writeProject(invalidRoot, 'lab');
    writeTicket(invalidRoot, 'core', 'CORE-GOOD');
    writeTicket(invalidRoot, 'lab', 'LAB-BROKEN', { blockedBy: ['MISSING'] });

    const expected = {
      status: 1,
      stdout: '',
      stderr: expect.stringMatching(/^local-tickets: Ticket "LAB-BROKEN".*lists missing dependency "MISSING" in blockedBy\.\n$/),
    };

    for (const args of [
      ['validate', '--json'],
      ['ticket', 'graph'],
      ['ticket', 'graph', '--format', 'json'],
      ['ticket', 'show', 'CORE-GOOD', '--json'],
      ['ticket', 'list', '--project', 'core', '--ready', '--json'],
      ['ticket', 'next', '--project', 'core', '--json'],
    ]) {
      expect(runCli(args, invalidRoot)).toEqual(expected);
    }
  });
});

describe('edit-title', () => {
  test('advertises both namespaces outside a workspace', () => {
    expect(runCli(['--help'], directory).stdout).toMatch(/edit-title +.*ticket or project/u);
    const help = runCli(['help', 'edit-title'], directory);
    expect(help).toMatchObject({
      status: 0, stderr: '', stdout: expect.stringContaining('edit-title <ticket|project> <id> <title>'),
    });
    expect(runCli(['edit-title', '--help'], directory)).toEqual(help);
  });

  test.each([
    ['ticket', 'A'], ['project', 'core', 'New', 'extra'], ['item', 'A', 'New'],
    ['ticket', ' ', 'New'], ['ticket', 'A', '  '], ['project', 'core', 'two\nlines'],
  ])('rejects invalid %s arguments before workspace discovery', (...args) => {
    expect(runCli(['edit-title', ...args], directory)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining('edit-title'),
    });
  });

  test.each(['ticket', 'project'])('edits only the selected %s at its stored path', entity => {
    const root = makeMutationWorkspace();
    const extra = { custom: { values: [1, 2] } };
    writeProject(root, 'core', { ...extra, default: true, priorityAdjustment: 1 });
    writeTicket(root, 'core', 'A');
    writeTicket(root, 'core', 'core', { ...extra, blockedBy: ['A'] });
    const ticket = join(root, 'work', 'tickets', 'core.md');
    const project = join(root, 'work', 'projects', 'core.md');
    const other = entity === 'ticket' ? project : ticket;
    const untouched = readFileSync(other);
    const target = join(root, 'work', entity + 's', 'custom.md');
    renameSync(entity === 'ticket' ? ticket : project, target);
    const original = readFileSync(target, 'utf8');
    const rest = '\r\n\r\n## Details\r\n# Keep this\r\n';
    writeFileSync(target, original + '\r\n\r\n# Stale' + rest);
    chmodSync(target, 0o640);
    const mode = statSync(target).mode;
    const title = 'New *work*';

    expect(runCli(['edit-title', entity, 'core', `  ${title}  `], root)).toMatchObject({
      status: 0, stdout: expect.stringContaining(title), stderr: '',
    });
    const updated = readFileSync(target, 'utf8');
    const marker = entity === 'ticket' ? 'local-tickets' : 'local-tickets-project';
    const metadata = (text: string) => parseDocumentMetadata(text, marker).metadata;
    expect(metadata(updated)).toEqual({ ...metadata(original), title });
    expect(updated.slice(updated.indexOf('-->'))).toBe('-->\r\n\r\n# New \\*work\\*' + rest);
    expect(statSync(target).mode).toBe(mode);
    expect(readFileSync(other)).toEqual(untouched);
  });

  test.each(['ticket', 'project'])('repairs absent and stale %s headings even with unchanged metadata', entity => {
    const root = makeMutationWorkspace();
    writeProject(root, 'core');
    writeTicket(root, 'core', 'core');
    const path = join(root, 'work', entity + 's', 'core.md');
    const original = readFileSync(path, 'utf8');
    for (const heading of ['', '\n\n# Stale']) {
      writeFileSync(path, original + heading + '\n\n## Notes\n');
      expect(runCli(['edit-title', entity, 'core', 'core'], root).status).toBe(0);
      expect(readFileSync(path, 'utf8')).toContain('-->\n\n# core\n\n## Notes\n');
    }
  });

  test.each(['ticket', 'project'])('leaves files unchanged after failed %s edits', entity => {
    const root = makeMutationWorkspace();
    writeProject(root, 'core');
    writeTicket(root, 'core', 'core');
    const path = join(root, 'work', entity + 's', 'core.md');
    const original = readFileSync(path);
    for (const [id, title] of [['missing', 'New'], ['core', ' '], ['core', 'Bad\ntitle']] as const) {
      expect(runCli(['edit-title', entity, id, title], root).status).toBe(1);
      expect(readFileSync(path)).toEqual(original);
    }

    writeTicket(root, 'core', 'invalid', { blockedBy: ['missing'] });
    expect(runCli(['edit-title', entity, 'core', 'New'], root).status).toBe(1);
    expect(readFileSync(path)).toEqual(original);
  });

  test('edits archived documents in place without changing lifecycle state', () => {
    const root = makeMutationWorkspace();
    addProjectArchive(root);
    writeProject(root, 'core', { status: 'closed', closedAt: createdAt });
    writeTicket(root, 'core', 'A', { status: 'done' });
    expect(runCli(['clean'], root).status).toBe(0);
    for (const [entity, id, status] of [['ticket', 'A', 'done'], ['project', 'core', 'closed']] as const) {
      expect(runCli(['edit-title', entity, id, 'New'], root).status).toBe(0);
      const file = join(root, 'work', 'archive', entity + 's', entity === 'ticket' ? 'core' : '', id + '.md');
      expect(readFileSync(file, 'utf8')).toContain(`"status": "${status}"`);
      expect(readFileSync(file, 'utf8')).toContain('# New');
    }
  });
});

describe('ticket mutation commands', () => {
  test('shows nested help outside a workspace', () => {
    expect(runCli(['ticket', 'add', '--help'], directory)).toMatchObject({
      status: 0,
      stderr: '',
      stdout: expect.stringContaining('Usage: local-tickets ticket add <title> [--priority N] [--id ID] [--project ID] [--json]'),
    });
    expect(runCli(['help', 'ticket', 'reopen'], directory)).toMatchObject({
      status: 0,
      stderr: '',
      stdout: expect.stringContaining('Usage: local-tickets ticket reopen <id> [--json]'),
    });
  });

  test.each([
    ['priority', '<id> <value> [--json]', 'Set a ticket’s base priority'],
    ['block', '<id> --on <dependency> [options]', 'Make <id> depend on the ticket specified by --on'],
    ['unblock', '<id> --from <dependency> [options]', 'Remove the dependency of <id> on the ticket specified by --from'],
  ])('shows the usage and purpose of ticket %s', (command, operands, description) => {
    const result = runCli(['ticket', command, '--help'], directory);
    expect(result).toMatchObject({ status: 0, stderr: '' });
    expect(result.stdout).toContain(`Usage: local-tickets ticket ${command} ${operands}\n`);
    expect(result.stdout).toContain(description);
  });

  test('creates a valid ticket with the configured ID and a readable template', () => {
    const root = makeMutationWorkspace();
    const nested = join(root, 'work', 'tickets');
    writeProject(root, 'core', { identifiers: { prefix: 'TASK', padding: 3 }, priorityAdjustment: -1 });

    const result = runCli(['ticket', 'add', 'Fix autosave', '--json'], nested);
    expect(result).toMatchObject({ status: 0, stderr: '' });
    const summary = {
      id: 'TASK-001',
      title: 'Fix autosave',
      project: 'core',
      status: 'open',
      priority: 2,
      priorityAdjustment: -1,
      effectivePriority: 1,
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      readiness: { state: 'ready' },
      blockedBy: [],
      blocks: [],
    };
    expect(JSON.parse(result.stdout)).toEqual(summary);
    expect(result.stdout.endsWith('\n')).toBe(true);
    expect(readdirSync(join(nested, 'core'))).toEqual(['TASK-001.md']);
    const show = runCli(['ticket', 'show', 'TASK-001', '--json'], root);
    expect(show).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(show.stdout)).toEqual({
      ...summary,
      body: expect.stringMatching(/^\n\n# Fix autosave\n[\s\S]*\n## Acceptance criteria\n\n- \[ \]/),
    });
    expect(runCli(['validate'], root)).toMatchObject({ status: 0, stderr: '' });
  });

  test('requires a project when ambiguous and honors default and explicit projects', () => {
    const root = makeMutationWorkspace();
    const tickets = join(root, 'work', 'tickets');
    writeProject(root, 'core');
    writeProject(root, 'lab');
    expect(runCli(['ticket', 'add', 'Ambiguous'], root)).toEqual({
      status: 1,
      stdout: '',
      stderr: expect.stringContaining('Specify --project. Available project IDs: "core", "lab".'),
    });
    expect(readdirSync(tickets)).toEqual([]);

    writeProject(root, 'core', { default: true });
    writeProject(root, 'future', { status: 'planned' });
    expect(runCli(['ticket', 'add', 'Default project'], root)).toEqual({
      status: 0,
      stdout: 'CORE-0001  Default project  (core, ready, priority 2, adjustment 0, effective 2)\n',
      stderr: '',
    });

    const args = ['--root', root, 'ticket', 'add', 'Fix *literal* #', '--id', 'CUSTOM', '--project', 'lab', '--priority', '0', '--json'];
    const result = runCli(args, directory);
    expect(result).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(result.stdout)).toMatchObject({
      id: 'CUSTOM', project: 'lab', title: 'Fix *literal* #', priority: 0,
    });
    const path = join(tickets, 'lab', 'CUSTOM.md');
    const before = readFileSync(path, 'utf8');
    expect(before).toContain('\n\n# Fix \\*literal\\* \\#\n');

    expect(runCli(args, directory)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining('Duplicate ticket ID "CUSTOM"'),
    });
    expect(runCli(['ticket', 'add', 'Planned', '--project', 'future'], root)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining('Cannot add a ticket to planned project'),
    });
    expect(readdirSync(tickets).sort()).toEqual(['core', 'lab']);
    expect(readdirSync(join(tickets, 'core'))).toEqual(['CORE-0001.md']);
    expect(readdirSync(join(tickets, 'lab'))).toEqual(['CUSTOM.md']);
    expect(readFileSync(path, 'utf8')).toBe(before);
  });

  test.each([
    [['add', ' '], 'one nonblank, single-line title'],
    [['add', 'Two\nlines'], 'one nonblank, single-line title'],
    [['add', 'New ticket', '--priority=-1'], 'non-negative safe integer'],
    [['add', 'New ticket', '--priority=1.5'], 'non-negative safe integer'],
    [['add', 'New ticket', '--priority=9007199254740993'], 'non-negative safe integer'],
    [['start'], 'exactly one nonblank ticket ID'],
    [['priority', 'WORK'], 'a nonblank ticket ID and a priority value'],
    [['priority', ' ', '2'], 'a nonblank ticket ID and a priority value'],
    [['priority', 'WORK', '--', '-1'], 'non-negative safe integer'],
    [['priority', 'WORK', '1.5'], 'non-negative safe integer'],
    [['priority', 'WORK', '9007199254740992'], 'non-negative safe integer'],
    [['block', 'WORK'], '--on requires a nonblank dependency ticket ID'],
    [['block', 'WORK', '--on', ' '], '--on requires a nonblank dependency ticket ID'],
    [['unblock', '--from', 'DEP'], 'exactly one nonblank ticket ID'],
    [['unblock', 'WORK'], '--from requires a nonblank dependency ticket ID'],
  ])('rejects invalid arguments %j before workspace discovery', (args, message) => {
    expect(runCli(['ticket', ...args], directory)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining(message),
    });
  });

  test('applies valid transitions and preserves the original body and extra metadata', () => {
    const root = makeMutationWorkspace();
    configureRetention(root, { tickets: { strategy: 'preserve' } });
    const body = '\r\n\r\n# Hand-edited heading\r\n\r\nKeep **this**.  ';
    writeProject(root, 'core');
    writeTicket(root, 'core', 'WORK', { note: { author: 'local' } }, body);
    writeTicket(root, 'core', 'NEXT', { blockedBy: ['WORK'] });
    const ticketPath = join(root, 'work', 'tickets', 'WORK.md');
    const dependentPath = join(root, 'work', 'tickets', 'NEXT.md');
    const dependent = readFileSync(dependentPath);
    const blocked = { state: 'blocked', unsatisfiedDependencies: ['WORK'] };

    expect(runCli(['ticket', 'start', 'WORK'], root)).toEqual({
      status: 0, stderr: '', stdout: 'WORK  WORK  (core, doing, priority 0, adjustment 0, effective 0)\n',
    });
    for (const [command, status, dependentReadiness] of [
      ['done', 'done', { state: 'ready' }],
      ['reopen', 'open', blocked],
      ['cancel', 'cancelled', blocked],
      ['reopen', 'open', blocked],
      ['start', 'doing', blocked],
      ['cancel', 'cancelled', blocked],
    ] as const) {
      const result = runCli(['ticket', command, 'WORK', '--json'], root);
      expect(result).toMatchObject({ status: 0, stderr: '' });
      expect(JSON.parse(result.stdout)).toMatchObject({
        id: 'WORK', project: 'core', status, readiness: { state: status === 'open' ? 'ready' : status }, blocks: ['NEXT'],
      });
      const next = runCli(['ticket', 'show', 'NEXT', '--json'], root);
      expect(next).toMatchObject({ status: 0, stderr: '' });
      expect(JSON.parse(next.stdout)).toMatchObject({ readiness: dependentReadiness });
    }

    const text = readFileSync(ticketPath, 'utf8');
    expect(text.endsWith(body)).toBe(true);
    expect(text).toContain('"note": {\n    "author": "local"\n  }');
    expect(readFileSync(dependentPath)).toEqual(dependent);
  });

  test('leaves ticket files intact when a transition or graph validation fails', () => {
    const root = makeMutationWorkspace();
    const tickets = join(root, 'work', 'tickets');
    writeProject(root, 'core');
    writeProject(root, 'history', { status: 'closed', closedAt: createdAt });
    writeTicket(root, 'core', 'WORK', {}, '\n\n# Original\n');
    writeTicket(root, 'history', 'FINISHED', { status: 'done' });
    const filenames = ['FINISHED.md', 'WORK.md'];
    const before = filenames.map(name => readFileSync(join(tickets, name)));

    for (const [command, id, diagnostic] of [
      ['done', 'WORK', 'Cannot change ticket "WORK" from open to done. Expected doing.'],
      ['reopen', 'WORK', 'Cannot change ticket "WORK" from open to open. Expected done or cancelled.'],
      ['start', 'FINISHED', 'Cannot change ticket "FINISHED" from done to doing. Expected open.'],
      ['reopen', 'FINISHED', 'is open in closed project "history"'],
      ['cancel', 'MISSING', 'Unknown ticket "MISSING".'],
    ] as const) {
      expect(runCli(['ticket', command, id, '--json'], root)).toMatchObject({
        status: 1, stdout: '', stderr: expect.stringContaining(diagnostic),
      });
    }
    expect(readdirSync(tickets).sort()).toEqual(filenames);
    expect(filenames.map(name => readFileSync(join(tickets, name)))).toEqual(before);
  });

  test('persists priority and cross-project dependencies and refreshes ready views', () => {
    const root = makeMutationWorkspace();
    const body = '\r\n\r\n# Hand-edited heading\r\n\r\nKeep **this**.  ';
    writeProject(root, 'core', { priorityAdjustment: -1 });
    writeProject(root, 'lab');
    writeTicket(root, 'core', 'WORK', { priority: 4, blockedBy: ['FINISHED'], note: { author: 'local' } }, body);
    writeTicket(root, 'lab', 'REVIEW', { priority: 2 });
    writeTicket(root, 'lab', 'FINISHED', { status: 'done' });
    const targetPath = join(root, 'work', 'tickets', 'WORK.md');
    const reviewPath = join(root, 'work', 'tickets', 'REVIEW.md');
    const reviewBefore = readFileSync(reviewPath);
    const nextArgs = ['ticket', 'next', '--json'];
    const listArgs = ['ticket', 'list', '--ready', '--json'];

    expect(JSON.parse(runCli(nextArgs, root).stdout)).toMatchObject({ id: 'REVIEW' });
    const priority = runCli(['ticket', 'priority', 'WORK', '1', '--json'], root);
    expect(priority).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(priority.stdout)).toMatchObject({
      id: 'WORK', priority: 1, priorityAdjustment: -1, effectivePriority: 0, readiness: { state: 'ready' },
    });
    expect(JSON.parse(runCli(nextArgs, root).stdout)).toMatchObject({ id: 'WORK' });
    expect(JSON.parse(runCli(listArgs, root).stdout)).toMatchObject([{ id: 'WORK' }, { id: 'REVIEW' }]);

    const block = runCli(['ticket', 'block', 'WORK', '--on', 'REVIEW', '--json'], root);
    expect(block).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(block.stdout)).toMatchObject({
      id: 'WORK', blockedBy: ['FINISHED', 'REVIEW'], readiness: { state: 'blocked', unsatisfiedDependencies: ['REVIEW'] },
    });
    expect(JSON.parse(runCli(['ticket', 'show', 'REVIEW', '--json'], root).stdout)).toMatchObject({ blocks: ['WORK'] });
    expect(JSON.parse(runCli(nextArgs, root).stdout)).toMatchObject({ id: 'REVIEW' });
    expect(JSON.parse(runCli(listArgs, root).stdout)).toMatchObject([{ id: 'REVIEW' }]);

    const unblock = runCli(['ticket', 'unblock', 'WORK', '--from', 'REVIEW', '--json'], root);
    expect(unblock).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(unblock.stdout)).toMatchObject({
      id: 'WORK', priority: 1, blockedBy: ['FINISHED'], readiness: { state: 'ready' },
    });
    expect(JSON.parse(runCli(nextArgs, root).stdout)).toMatchObject({ id: 'WORK' });
    expect(JSON.parse(runCli(listArgs, root).stdout)).toMatchObject([{ id: 'WORK' }, { id: 'REVIEW' }]);

    const text = readFileSync(targetPath, 'utf8');
    expect(text.endsWith(body)).toBe(true);
    expect(text).toContain('"note": {\n    "author": "local"\n  }');
    expect(readFileSync(reviewPath)).toEqual(reviewBefore);
    expect(readdirSync(join(root, 'work', 'tickets')).sort()).toEqual(['FINISHED.md', 'REVIEW.md', 'WORK.md']);
    expect(runCli(['validate'], root)).toMatchObject({ status: 0, stderr: '' });
  });

  test('names both endpoints and reports the dependent ticket’s readiness in human output', () => {
    const root = makeMutationWorkspace();
    writeProject(root, 'core');
    writeTicket(root, 'core', 'WORK');
    writeTicket(root, 'core', 'REVIEW');

    expect(runCli(['ticket', 'block', 'WORK', '--on', 'REVIEW'], root)).toEqual({
      status: 0, stderr: '',
      stdout: '"WORK" now depends on "REVIEW".\nWORK  WORK  (core, blocked, priority 0, adjustment 0, effective 0)\n',
    });
    expect(runCli(['ticket', 'unblock', 'WORK', '--from', 'REVIEW'], root)).toEqual({
      status: 0, stderr: '',
      stdout: '"WORK" no longer depends on "REVIEW".\nWORK  WORK  (core, ready, priority 0, adjustment 0, effective 0)\n',
    });
  });

  test('rejects invalid dependency changes without modifying any ticket files', () => {
    const root = makeMutationWorkspace();
    const tickets = join(root, 'work', 'tickets');
    writeProject(root, 'core');
    writeProject(root, 'lab');
    writeTicket(root, 'core', 'A');
    writeTicket(root, 'lab', 'B', { blockedBy: ['A'] });
    writeTicket(root, 'core', 'C', { blockedBy: ['B'] });
    const filenames = ['A.md', 'B.md', 'C.md'];
    const before = filenames.map(name => readFileSync(join(tickets, name)));

    for (const [args, message] of [
      [['priority', 'MISSING', '1'], 'Unknown ticket "MISSING".'],
      [['block', 'MISSING', '--on', 'A'], 'Unknown ticket "MISSING".'],
      [['block', 'A', '--on', 'MISSING'], 'lists missing dependency "MISSING"'],
      [['block', 'B', '--on', 'A'], 'lists dependency "A" more than once'],
      [['block', 'A', '--on', 'A'], 'lists itself in blockedBy'],
      [['block', 'A', '--on', 'C'], 'Dependency cycle:'],
      [['unblock', 'MISSING', '--from', 'A'], 'Unknown ticket "MISSING".'],
      [['unblock', 'A', '--from', 'MISSING'], 'Unknown ticket "MISSING".'],
      [['unblock', 'A', '--from', 'B'], 'Ticket "A" does not depend on "B".'],
    ] as const) {
      expect(runCli(['ticket', ...args, '--json'], root)).toMatchObject({
        status: 1, stdout: '', stderr: expect.stringContaining(message),
      });
      expect(readdirSync(tickets).sort()).toEqual(filenames);
      expect(filenames.map(name => readFileSync(join(tickets, name)))).toEqual(before);
    }
  });

  test('reports a failed creation write and removes the staging file', () => {
    const root = makeMutationWorkspace();
    const tickets = join(root, 'work', 'tickets');
    writeProject(root, 'core');
    writeTicket(root, 'core', 'WORK');
    const existing = join(tickets, 'WORK.md');
    const before = readFileSync(existing);
    const folder = join(tickets, 'core');
    mkdirSync(join(folder, 'CUSTOM.md'), { recursive: true });

    expect(runCli(['ticket', 'add', 'New ticket', '--id', 'CUSTOM', '--json'], root)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining('Could not write ticket'),
    });
    expect(readdirSync(folder)).toEqual(['CUSTOM.md']);
    expect(readdirSync(tickets).sort()).toEqual(['WORK.md', 'core']);
    expect(readFileSync(existing)).toEqual(before);
  });
});

describe('project lifecycle commands', () => {
  test('registers the project group and all six commands outside a workspace', () => {
    const group = runCli(['project', '--help'], directory);
    expect(group).toMatchObject({ status: 0, stderr: '', stdout: expect.stringContaining('Usage: local-tickets project <command>') });
    for (const subcommand of ['add', 'show', 'list', 'start', 'close', 'reopen']) {
      expect(group.stdout).toMatch(new RegExp(`^  ${subcommand} +\\S`, 'm'));
      expect(runCli(['help', 'project', subcommand], directory)).toMatchObject({
        status: 0, stderr: '', stdout: expect.stringContaining(`Usage: local-tickets project ${subcommand}`),
      });
    }
  });

  test('adds a planned project with a literal title heading and a closing summary section', () => {
    const root = makeMutationWorkspace();
    const result = runCli(['project', 'add', 'core', '--title', '  Core *work*  ', '--prefix', 'TASK', '--json'], root);
    const summary = {
      id: 'core',
      title: 'Core *work*',
      status: 'planned',
      default: true,
      priorityAdjustment: 0,
      identifiers: { strategy: 'sequential', prefix: 'TASK', padding: 4 },
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      archived: false,
    };
    expect(result).toMatchObject({ status: 0, stderr: '' });
    expect(result.stdout.endsWith('\n')).toBe(true);
    expect(JSON.parse(result.stdout)).toEqual(summary);

    const path = join(root, 'work', 'projects', 'core.md');
    expect(readFileSync(path, 'utf8')).toContain('"title": "Core *work*"');
    const show = runCli(['project', 'show', 'core', '--json'], root);
    expect(show).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(show.stdout)).toEqual({
      ...summary,
      body: expect.stringMatching(/^\n\n# Core \\\*work\\\*\n[\s\S]*\n## Closing summary\n$/),
    });
    expect(runCli(['project', 'show', 'core'], root).stdout).toContain('core  Core *work*  (planned, default)\n');
    expect(runCli(['project', 'add', 'lab', '--json'], root).stdout).toContain('"title":"lab"');
    expect(runCli(['project', 'show', 'lab', '--json'], root).stdout).toContain('"prefix":"LAB"');
  });

  test.each([
    [['add'], 'requires exactly one nonblank project ID'],
    [['add', 'CORE', '--title', ' '], 'title must be nonblank and single-line'],
    [['add', 'CORE', '--title', 'Too\nmany lines'], 'title must be nonblank and single-line'],
    [['add', 'CORE', '--prefix', ' '], '--prefix must be nonblank'],
    [['list', '--active', '--all'], 'Choose only one'],
    [['list', '--active', '--planned'], 'Choose only one'],
    [['list', 'extra'], 'takes no positional arguments'],
    [['show'], 'requires exactly one nonblank project ID'],
    [['close', ''], 'requires exactly one nonblank project ID'],
  ])('validates arguments before loading the workspace for %j', (args, message) => {
    expect(runCli(['project', ...args], directory)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining(message),
    });
  });

  test('lists projects by status and ID across regular and archive directories', () => {
    const root = makeMutationWorkspace();
    const archive = addProjectArchive(root);
    writeProject(root, 'zeta');
    writeProject(root, 'beta');
    writeProject(root, 'future', { status: 'planned' });
    writeProject(root, 'alpha', { status: 'closed', closedAt: createdAt });
    renameSync(join(root, 'work', 'projects', 'alpha.md'), join(archive, 'alpha.md'));
    writeProject(root, 'legacy', { status: 'closed', closedAt: createdAt });

    for (const [opts, ids] of [
      [[], ['beta', 'zeta']],
      [['--active'], ['beta', 'zeta']],
      [['--planned'], ['future']],
      [['--closed'], ['alpha', 'legacy']],
      [['--all'], ['alpha', 'beta', 'future', 'legacy', 'zeta']],
    ] as const) {
      const result = runCli(['project', 'list', ...opts, '--json'], root);
      expect(result).toMatchObject({ status: 0, stderr: '' });
      expect(JSON.parse(result.stdout)).toMatchObject(ids.map(id => ({ id })));
    }

    const show = runCli(['project', 'show', 'alpha', '--json'], root);
    expect(JSON.parse(show.stdout)).toMatchObject({ id: 'alpha', status: 'closed', archived: true, closedAt: createdAt });
    expect(runCli(['project', 'show', 'missing'], root)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining('Unknown project "missing"'),
    });
    expect(runCli(['project', 'start', 'missing'], root)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining('Unknown project "missing"'),
    });
    expect(runCli(['project', 'list', '--json'], makeMutationWorkspace()).stdout).toBe('[]\n');
    expect(runCli(['project', 'list'], makeMutationWorkspace()).stdout).toBe('No matching projects.\n');

    const archivedPath = join(archive, 'alpha.md');
    const original = readFileSync(archivedPath);
    expect(runCli(['project', 'reopen', 'alpha'], root)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining('Move it to the regular project directory first.'),
    });
    expect(readFileSync(archivedPath)).toEqual(original);
  });

  test('refuses duplicate IDs, prefixes, unsafe filenames, and occupied destinations', () => {
    const root = makeMutationWorkspace();
    const archive = addProjectArchive(root);
    const projects = join(root, 'work', 'projects');
    writeProject(root, 'core');
    writeProject(root, 'legacy', { status: 'closed', closedAt: createdAt });
    renameSync(join(projects, 'legacy.md'), join(archive, 'legacy.md'));
    mkdirSync(join(projects, 'occupied.md'));
    const original = readFileSync(join(projects, 'core.md'));
    for (const [args, message] of [
      [['core'], 'Duplicate project ID "core"'],
      [['legacy'], 'Duplicate project ID "legacy"'],
      [['lab', '--prefix', 'CORE'], 'Duplicate identifiers.prefix "CORE"'],
      [['lab', '--prefix', 'LEGACY'], 'Duplicate identifiers.prefix "LEGACY"'],
      [['../escape'], 'cannot be used as a project filename'],
      [['CON'], 'cannot be used as a project filename'],
      [['lab', '--prefix', 'bad/prefix'], 'cannot be used in a ticket filename'],
      [['occupied'], 'Could not write project'],
    ] as const) {
      expect(runCli(['project', 'add', ...args, '--json'], root)).toMatchObject({
        status: 1, stdout: '', stderr: expect.stringContaining(message),
      });
    }
    expect(readdirSync(projects).sort()).toEqual(['core.md', 'occupied.md']);
    expect(readFileSync(join(projects, 'core.md'))).toEqual(original);
  });

  test.each([
    ['start', 'active'], ['start', 'closed'],
    ['close', 'planned'], ['close', 'closed'],
    ['reopen', 'planned'], ['reopen', 'active'],
  ])('refuses to %s a project from %s without writing', (command, status) => {
    const root = makeMutationWorkspace();
    writeProject(root, 'core', { status, ...(status === 'closed' ? { closedAt: createdAt } : {}) });
    const path = join(root, 'work', 'projects', 'core.md');
    const original = readFileSync(path);
    expect(runCli(['project', command, 'core'], root)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining(`Cannot ${command} project "core" from ${status}`),
    });
    expect(readFileSync(path)).toEqual(original);
  });

  test('refuses to close implicit and explicit defaults until another default is selected', () => {
    const root = makeMutationWorkspace();
    const path = join(root, 'work', 'projects', 'core.md');
    writeProject(root, 'core');
    for (const isExplicit of [false, true]) {
      if (isExplicit) {
        writeProject(root, 'core', { default: true });
        writeProject(root, 'lab');
      }

      const original = readFileSync(path);
      expect(runCli(['project', 'close', 'core', '--json'], root)).toMatchObject({
        status: 1, stdout: '', stderr: expect.stringContaining('Cannot close default project "core"'),
      });
      expect(readFileSync(path)).toEqual(original);
    }

    writeProject(root, 'core');
    writeProject(root, 'lab', { default: true });
    const result = runCli(['project', 'close', 'core', '--json'], root);
    expect(result).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(result.stdout)).toMatchObject({ id: 'core', status: 'closed', default: false });
  });

  test('only closes explicitly after terminal work and reopens without changing project content or ticket IDs', () => {
    const root = makeMutationWorkspace();
    const archive = addProjectArchive(root);
    const ticketArchive = join(archive, '..', 'tickets');
    mkdirSync(ticketArchive);
    const projectFile = join(root, 'work', 'projects', 'custom-name.md');
    const body = '\r\n\r\nCustom **Markdown**.\r\n\r\n## Closing summary\r\n\r\nHuman notes';
    const metadata = {
      id: 'core', title: 'Core', status: 'planned', createdAt,
      identifiers: { prefix: 'CORE' }, custom: { notes: 'Preserve --> as data.' },
    };
    writeFileSync(projectFile, metadataComment('local-tickets-project', metadata) + body);
    chmodSync(projectFile, 0o640);
    const originalMode = statSync(projectFile).mode;
    writeProject(root, 'lab', { default: true });
    const start = runCli(['project', 'start', 'core', '--json'], root);
    expect(start).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(start.stdout)).toMatchObject({ id: 'core', status: 'active' });

    writeTicket(root, 'core', 'CORE-0001');
    writeTicket(root, 'core', 'CORE-0002', { status: 'cancelled' });
    renameSync(join(root, 'work', 'tickets', 'CORE-0002.md'), join(ticketArchive, 'CORE-0002.md'));
    writeTicket(root, 'lab', 'LAB-0001', { blockedBy: ['CORE-0001'] });
    const original = readFileSync(projectFile);
    expect(runCli(['project', 'close', 'core', '--json'], root)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining('is open in closed project "core"'),
    });
    expect(readFileSync(projectFile)).toEqual(original);
    expect(runCli(['ticket', 'start', 'CORE-0001'], root).status).toBe(0);
    expect(runCli(['project', 'close', 'core', '--json'], root)).toMatchObject({
      status: 1, stdout: '', stderr: expect.stringContaining('is doing in closed project "core"'),
    });
    expect(readFileSync(projectFile)).toEqual(original);

    expect(runCli(['ticket', 'done', 'CORE-0001'], root).status).toBe(0);
    const show = () => runCli(['project', 'show', 'core', '--json'], root).stdout;
    expect(JSON.parse(show())).toMatchObject({ status: 'active', body });
    const tickets = [
      join(ticketArchive, 'core', 'CORE-0001.md'),
      join(ticketArchive, 'CORE-0002.md'),
      join(root, 'work', 'tickets', 'LAB-0001.md'),
    ];
    const snapshots = tickets.map(path => readFileSync(path));

    const close = runCli(['project', 'close', 'core', '--json'], root);
    expect(close).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(close.stdout)).toMatchObject({
      status: 'closed', archived: true, closedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
    });
    expect(JSON.parse(show())).toMatchObject({ status: 'closed', body });
    expect(runCli(['ticket', 'add', 'Later work', '--project', 'core'], root).status).toBe(1);

    expect(runCli(['project', 'reopen', 'core'], root).status).toBe(1);
    renameSync(join(archive, 'custom-name.md'), projectFile);
    const reopen = runCli(['project', 'reopen', 'core', '--json'], root);
    expect(reopen).toMatchObject({ status: 0, stderr: '' });
    const reopened: unknown = JSON.parse(reopen.stdout);
    expect(reopened).toMatchObject({ id: 'core', status: 'active' });
    expect(reopened).not.toHaveProperty('closedAt');
    expect(statSync(projectFile).mode).toBe(originalMode);
    const revised = readFileSync(projectFile, 'utf8');
    expect(revised.endsWith(body)).toBe(true);
    const stored: unknown = JSON.parse(revised.slice(revised.indexOf('\n') + 1, revised.indexOf('\n-->')));
    expect(stored).toEqual({ ...metadata, status: 'active' });
    expect(tickets.map(path => readFileSync(path))).toEqual(snapshots);

    writeProject(root, 'lab');
    writeFileSync(projectFile, metadataComment('local-tickets-project', {
      ...metadata, status: 'active', default: true,
    }) + body);
    const newTicket = runCli(['ticket', 'add', 'Later work', '--json'], root);
    expect(newTicket).toMatchObject({ status: 0, stderr: '' });
    expect(JSON.parse(newTicket.stdout)).toMatchObject({ id: 'CORE-0003', project: 'core' });
    expect(runCli(['validate'], root)).toMatchObject({ status: 0, stderr: '' });
  });
});

describe('ticket layout cleanup', () => {
  test('reconciles a custom ticket archive and regular tickets together in both directions', () => {
    const root = makeMutationWorkspace();
    const work = join(root, 'work');
    const archive = join(work, 'history', 'completed');
    const tickets = join(work, 'tickets');
    const run = (...args: string[]) => execFileSync(execPath, [entry, ...args], { cwd: root, encoding: 'utf8' });
    const configure = (groupTicketsByProject: boolean) => writeFileSync(join(root, '.local-tickets'), JSON.stringify({
      schemaVersion: 1, directory: 'work', groupTicketsByProject,
      retention: { tickets: { strategy: 'archive', directory: 'history/completed' } },
    }));
    configure(true);
    writeProject(root, 'core', { default: true });
    writeProject(root, 'lab');
    run('ticket', 'add', 'First');
    run('ticket', 'add', 'Second', '--project', 'lab');
    run('ticket', 'add', 'Third');
    run('ticket', 'block', 'CORE-0002', '--on', 'CORE-0001');
    run('ticket', 'start', 'CORE-0001');
    run('ticket', 'done', 'CORE-0001');
    run('ticket', 'cancel', 'LAB-0001');

    const grouped = join(archive, 'core', 'draft.md');
    renameSync(join(archive, 'core', 'CORE-0001.md'), grouped);
    chmodSync(grouped, 0o640);
    const original = readFileSync(grouped);
    const mode = statSync(grouped).mode;
    expect(run('ticket', 'list', '--status', 'done')).toContain('CORE-0001');
    expect(run('ticket', 'list', '--status', 'cancelled')).toContain('LAB-0001');
    expect(run('ticket', 'next')).toContain('CORE-0002');
    for (const group of [false, true]) {
      configure(group);
      const before = readdirSync(work, { recursive: true });
      const preview = run('clean', '--dry-run');
      expect(preview.match(/Would move ticket/g)).toHaveLength(3);
      expect(preview).toContain('history/completed/core/draft.md');
      expect(preview).toContain('tickets/core/CORE-0002.md');
      expect(readdirSync(work, { recursive: true })).toEqual(before);
      expect(run('clean')).toBe(preview.replaceAll('Would move', 'Moved'));
      expect(run('clean')).toBe('No pending cleanup.\n');
      const path = group ? grouped : join(archive, 'draft.md');
      expect(readFileSync(path)).toEqual(original);
      expect(statSync(path).mode).toBe(mode);
      expect(existsSync(join(archive, group ? 'lab' : '', 'LAB-0001.md'))).toBe(true);
      expect(existsSync(join(tickets, group ? 'core' : '', 'CORE-0002.md'))).toBe(true);
      expect(run('ticket', 'show', 'CORE-0001')).toContain('First');
      expect(run('ticket', 'next')).toContain('CORE-0002');
      expect(run('validate')).toContain('Workspace is valid');
    }
    expect(run('ticket', 'add', 'Later', '--project', 'lab')).toContain('LAB-0002');
  }, 20000);

  test('previews, groups and flattens mixed layouts without rewriting documents', () => {
    const root = makeMutationWorkspace();
    writeProject(root, 'core');
    writeProject(root, 'lab');
    writeTicket(root, 'lab', 'Z', { blockedBy: ['A'] }, '\r\n\r\n# Custom\r\n');
    writeTicket(root, 'core', 'A', { status: 'done' });
    writeTicket(root, 'core', 'B');
    const work = join(root, 'tracking');
    renameSync(join(root, 'work'), work);
    const tickets = join(work, 'tickets');
    const config = join(root, '.local-tickets');
    const settings = { schemaVersion: 1, directory: 'tracking', retention: { tickets: { strategy: 'preserve' } } };
    writeFileSync(config, JSON.stringify(settings));
    const run = (...args: string[]) => execFileSync(execPath, [entry, ...args], { cwd: root, encoding: 'utf8' });
    const flat = join(tickets, 'draft.md');
    const grouped = join(tickets, 'lab', 'draft.md');
    renameSync(join(tickets, 'Z.md'), flat);
    mkdirSync(join(tickets, 'core'));
    renameSync(join(tickets, 'B.md'), join(tickets, 'core', 'B.md'));
    mkdirSync(join(tickets, 'notes'));
    writeFileSync(join(tickets, 'notes', 'ignored.md'), 'keep');
    writeFileSync(join(tickets, '.gitkeep'), '');
    chmodSync(flat, 0o640);
    const snapshot = (path: string) => {
      const { mode, mtimeMs } = statSync(path);
      return { mode, mtimeMs, bytes: readFileSync(path) };
    };
    const original = snapshot(flat);
    const entries = readdirSync(tickets, { recursive: true });
    const summary = run('ticket', 'show', 'Z', '--json');
    run('validate');
    expect(run('clean', '--dry-run')).toBe(
      'Would move ticket "A" from "tickets/A.md" to "tickets/core/A.md".\n'
      + 'Would move ticket "Z" from "tickets/draft.md" to "tickets/lab/draft.md".\n',
    );
    expect(readdirSync(tickets, { recursive: true })).toEqual(entries);
    expect(snapshot(flat)).toEqual(original);
    writeFileSync(config, JSON.stringify({ ...settings, groupTicketsByProject: true }));
    const apply = () => {
      const preview = run('clean', '--dry-run');
      expect(run('clean')).toBe(preview.replaceAll('Would move', 'Moved'));
      expect(run('clean')).toBe('No pending cleanup.\n');
      expect(run('ticket', 'show', 'Z', '--json')).toBe(summary);
    };
    apply();
    expect(snapshot(grouped)).toEqual(original);
    expect(existsSync(flat)).toBe(false);

    writeFileSync(config, JSON.stringify({ ...settings, groupTicketsByProject: false }));
    apply();
    expect(snapshot(flat)).toEqual(original);
    expect(readdirSync(join(tickets, 'lab'))).toEqual([]);
    expect(readdirSync(join(tickets, 'core'))).toEqual([]);
    expect(readFileSync(join(tickets, 'notes', 'ignored.md'), 'utf8')).toBe('keep');
    expect(existsSync(join(tickets, '.gitkeep'))).toBe(true);
    run('edit-title', 'ticket', 'Z', 'New title');
    expect(readFileSync(flat, 'utf8')).toContain('# New title');
  }, 15000);

  test('checks colliding names before deletion and moves rewritten dependents into vacated paths', () => {
    const root = makeMutationWorkspace();
    const tickets = join(root, 'work', 'tickets');
    writeFileSync(join(root, '.local-tickets'), JSON.stringify({
      schemaVersion: 1, directory: 'work', groupTicketsByProject: false, retention: { tickets: { strategy: 'delete' } },
    }));
    writeProject(root, 'core');
    writeProject(root, 'lab');
    writeTicket(root, 'core', 'DONE', { status: 'done' });
    for (const [project, id] of [['core', 'A'], ['lab', 'B']] as const) {
      mkdirSync(join(tickets, project));
      writeTicket(root, project, id, { blockedBy: ['DONE'] });
      renameSync(join(tickets, id + '.md'), join(tickets, project, 'DONE.md'));
    }

    for (const args of [['clean', '--dry-run'], ['clean']]) {
      const result = runCli(args, root);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('Tickets "A" and "B" both target');
      expect(existsSync(join(tickets, 'DONE.md'))).toBe(true);
    }
    renameSync(join(tickets, 'lab', 'DONE.md'), join(tickets, 'lab', 'custom.md'));
    const preview = runCli(['clean', '--dry-run'], root);
    expect(preview.stdout).toContain('Would delete ticket "DONE".\nWould move ticket "A"');
    expect(runCli(['clean'], root).stdout).toBe(preview.stdout.replace('Would delete', 'Deleted').replaceAll('Would move', 'Moved'));
    const document = readFileSync(join(tickets, 'DONE.md'), 'utf8');
    expect(parseDocumentMetadata(document, 'local-tickets').metadata).toMatchObject({ id: 'A', blockedBy: [] });
    expect(runCli(['validate'], root).status).toBe(0);
  });

  test('rejects a target occupied by a stationary ticket, directory or dangling link', () => {
    const root = makeMutationWorkspace();
    writeProject(root, 'core');
    writeTicket(root, 'core', 'A');
    writeTicket(root, 'core', 'B');
    const tickets = join(root, 'work', 'tickets');
    const target = join(tickets, 'core', 'A.md');
    mkdirSync(join(tickets, 'core'));
    renameSync(join(tickets, 'B.md'), target);
    expect(runCli(['clean'], root).stderr).toContain('already occupied by ticket "B"');
    rmSync(target);
    mkdirSync(target);
    expect(runCli(['clean', '--dry-run'], root).stderr).toContain('already occupied');
    rmSync(target, { recursive: true });
    symlinkSync(join(root, 'missing'), target);
    expect(runCli(['clean'], root).stderr).toContain('already occupied');
    expect(existsSync(join(tickets, 'A.md'))).toBe(true);
  });
});

describe('retention commands', () => {
  test('registers clean and rejects positional arguments before discovery', () => {
    expect(runCli(['clean', '--help'], directory).stdout).toContain('Usage: local-tickets clean [--dry-run]');
    expect(runCli(['clean', 'extra'], directory)).toMatchObject({
      status: 1, stderr: expect.stringContaining('takes no positional arguments'),
    });
  });

  test.each([
    ['preserve', 'preserve'], ['preserve', 'archive'],
    ['archive', 'preserve'], ['archive', 'archive'],
    ['delete', 'preserve'], ['delete', 'archive'], ['delete', 'delete'],
  ])('applies ticket %s and project %s retention independently', (tickets, projects) => {
    const root = makeMutationWorkspace();
    const work = join(root, 'work');
    configureRetention(root, {
      tickets: tickets === 'archive' ? { strategy: tickets, directory: 'history/work' } : { strategy: tickets },
      projects: { strategy: projects },
    });
    writeProject(root, 'core');
    writeProject(root, 'lab', { default: true });
    writeTicket(root, 'core', 'CORE-1', { status: 'doing' });
    writeTicket(root, 'lab', 'LAB-1', { blockedBy: ['CORE-1'] }, '\n\nMention CORE-1 in prose.');
    expect(runCli(['ticket', 'done', 'CORE-1', '--json'], root)).toMatchObject({ status: 0, stderr: '' });
    expect(runCli(['project', 'list'], root).stdout).toContain('core');
    expect(runCli(['ticket', 'list'], root).stdout).not.toContain('CORE-1');
    const terminal = runCli(['ticket', 'show', 'CORE-1'], root);
    expect(terminal.status).toBe(tickets === 'delete' ? 1 : 0);
    expect(existsSync(join(work, 'tickets', 'CORE-1.md'))).toBe(tickets === 'preserve');
    expect(existsSync(join(work, 'history/work/core', 'CORE-1.md'))).toBe(tickets === 'archive');
    const dependent = runCli(['ticket', 'show', 'LAB-1', '--json'], root);
    expect(JSON.parse(dependent.stdout)).toMatchObject({
      body: '\n\nMention CORE-1 in prose.',
      blockedBy: tickets === 'delete' ? [] : ['CORE-1'],
      readiness: { state: 'ready' },
    });

    expect(runCli(['project', 'close', 'core', '--json'], root)).toMatchObject({ status: 0, stderr: '' });
    expect(runCli(['project', 'list'], root).stdout).not.toContain('core');
    expect(runCli(['project', 'list', '--closed'], root).stdout.includes('core')).toBe(projects !== 'delete');
    expect(existsSync(join(work, 'projects', 'core.md'))).toBe(projects === 'preserve');
    expect(existsSync(join(work, 'archive/projects', 'core.md'))).toBe(projects === 'archive');
    const result = runCli(['clean'], root);
    expect(result.status).toBe(0);
    expect(existsSync(join(work, 'tickets', 'core', 'CORE-1.md'))).toBe(tickets === 'preserve');
    expect(existsSync(join(work, 'tickets', 'lab', 'LAB-1.md'))).toBe(true);
    expect(runCli(['clean'], root).stdout).toBe('No pending cleanup.\n');
  });

  test.each(['preserve', 'archive'])('refuses project deletion configurations with %s tickets', strategy => {
    const root = makeMutationWorkspace();
    configureRetention(root, { tickets: { strategy }, projects: { strategy: 'delete' } });
    writeProject(root, 'core', { status: 'closed', closedAt: createdAt });
    writeTicket(root, 'core', 'CORE-1', { status: 'done' });
    if (strategy === 'archive') {
      const archive = join(root, 'work', 'archive', 'tickets');
      mkdirSync(archive, { recursive: true });
      renameSync(join(root, 'work', 'tickets', 'CORE-1.md'), join(archive, 'CORE-1.md'));
    }
    expect(runCli(['clean'], root)).toMatchObject({
      status: 1, stderr: expect.stringContaining('requires ticket delete retention'),
    });
    expect(existsSync(join(root, 'work', 'projects', 'core.md'))).toBe(true);
  });

  test('keeps cancelled dependencies blocked and reconciles a chain before deleting its project', () => {
    const root = makeMutationWorkspace();
    configureRetention(root, { tickets: { strategy: 'delete' }, projects: { strategy: 'delete' } });
    writeProject(root, 'core');
    writeProject(root, 'lab', { default: true });
    writeTicket(root, 'core', 'A');
    writeTicket(root, 'core', 'B', { status: 'cancelled', blockedBy: ['A'] });
    writeTicket(root, 'lab', 'C', { blockedBy: ['B'] });
    writeTicket(root, 'lab', 'D', { status: 'done' });
    expect(runCli(['ticket', 'cancel', 'A'], root)).toMatchObject({
      status: 0, stderr: expect.stringContaining('referenced by tickets "B"'),
    });
    expect(runCli(['project', 'close', 'core'], root)).toMatchObject({
      status: 0, stderr: expect.stringContaining('still owns tickets "A", "B"'),
    });
    expect(runCli(['validate', '--json'], root).stdout).toContain('"blockedBy":["A","B"]');
    expect(runCli(['clean'], root).stdout).toContain('referenced by tickets "C"');
    const blocked = runCli(['ticket', 'show', 'C', '--json'], root);
    expect(JSON.parse(blocked.stdout)).toMatchObject({ readiness: { state: 'blocked', unsatisfiedDependencies: ['B'] } });
    const dependent = join(root, 'work', 'tickets', 'lab', 'C.md');
    writeFileSync(dependent, readFileSync(dependent, 'utf8').replace('"status":"open"', '"status":"done"'));

    const paths = ['tickets/core/A.md', 'tickets/core/B.md', 'tickets/lab/C.md', 'projects/core.md'].map(path => join(root, 'work', path));
    const before = paths.map(path => readFileSync(path));
    expect(runCli(['clean', '--dry-run'], root).stdout).toBe(
      'Would delete ticket "C".\nWould delete ticket "B".\nWould delete ticket "A".\nWould delete project "core".\n',
    );
    expect(paths.map(path => readFileSync(path))).toEqual(before);
    expect(runCli(['clean'], root).stdout).toBe(
      'Deleted ticket "C".\nDeleted ticket "B".\nDeleted ticket "A".\nDeleted project "core".\n',
    );
    expect(paths.some(existsSync)).toBe(false);
    expect(runCli(['clean'], root).stdout).toBe('No pending cleanup.\n');
  });

  test.each(['', 'core'])('previews archive work and retries a collision under tickets/%s', folder => {
    const root = makeMutationWorkspace();
    const work = join(root, 'work');
    configureRetention(root, { tickets: { strategy: 'archive' }, projects: { strategy: 'archive' } });
    writeProject(root, 'core', { status: 'closed', closedAt: createdAt });
    writeTicket(root, 'core', 'CORE-1', { status: 'done' });
    const source = join(work, 'tickets', folder, 'CORE-1.md');
    if (folder) {
      mkdirSync(join(work, 'tickets', folder));
      renameSync(join(work, 'tickets/CORE-1.md'), source);
    }
    expect(runCli(['clean', '--dry-run'], root).stdout).toBe('Would archive ticket "CORE-1".\nWould archive project "core".\n');
    expect(existsSync(join(work, 'archive'))).toBe(false);
    const collision = join(work, 'archive/tickets/core/CORE-1.md');
    mkdirSync(collision, { recursive: true });
    expect(runCli(['clean', '--dry-run'], root)).toMatchObject({
      status: 1, stderr: expect.stringContaining('already occupied'),
    });
    expect(runCli(['clean'], root)).toMatchObject({ status: 1, stderr: expect.stringContaining('already occupied') });
    expect(existsSync(source)).toBe(true);
    renameSync(collision, join(work, 'archive/tickets/other'));
    expect(runCli(['clean'], root).stdout).toBe('Archived ticket "CORE-1".\nArchived project "core".\n');
    expect(existsSync(source)).toBe(false);
    expect(statSync(collision).isFile()).toBe(true);
  });

  test.each(['archive', 'delete'])('applies %s immediately to an unreferenced cancelled ticket', strategy => {
    const root = makeMutationWorkspace();
    configureRetention(root, { tickets: { strategy } });
    writeProject(root, 'core');
    writeTicket(root, 'core', 'CORE-1');
    expect(runCli(['ticket', 'cancel', 'CORE-1'], root)).toMatchObject({ status: 0, stderr: '' });
    expect(existsSync(join(root, 'work/tickets/CORE-1.md'))).toBe(false);
    const archivePath = join(root, 'work/archive/tickets/core/CORE-1.md');
    expect(existsSync(archivePath)).toBe(strategy === 'archive');
  });

  test('requires an archived ticket to be terminal and moved back before reopening', () => {
    const root = makeMutationWorkspace();
    configureRetention(root, { tickets: { strategy: 'archive' } });
    writeProject(root, 'core');
    writeTicket(root, 'core', 'CORE-1');
    expect(runCli(['ticket', 'cancel', 'CORE-1'], root).status).toBe(0);
    expect(runCli(['ticket', 'reopen', 'CORE-1'], root).stderr).toContain('Move it to the regular ticket directory');
    writeTicket(root, 'core', 'CORE-2');
    renameSync(join(root, 'work/tickets/CORE-2.md'), join(root, 'work/archive/tickets/CORE-2.md'));
    expect(runCli(['validate'], root)).toMatchObject({
      status: 1, stderr: expect.stringContaining('must be terminal'),
    });
  });
});

test('validates the bootstrapped backlog from root and a nested directory', () => {
  const root = runCli(['validate'], repo);
  expect(root).toEqual({
    status: 0,
    stdout: expect.stringMatching(/^Workspace is valid \(\d+ projects, \d+ tickets\)\.\n$/),
    stderr: '',
  });
  expect(runCli(['validate'], join(repo, 'work', 'tickets'))).toEqual(root);
});

describe('workspace initialization', () => {
  test('discovers a fresh Git root, creates a usable active project and leaves a repeat untouched', () => {
    const root = mkdtempSync(join(directory, 'fresh-'));
    execFileSync('git', ['init', '-q'], { cwd: root });
    const child = join(root, 'src');
    mkdirSync(child);
    const result = runCli(['init'], child);
    expect(result).toMatchObject({ status: 0, stderr: '' });
    expect(result.stdout).toContain('Project work is tracked under `work/`; see `work/AGENTS.md` and use `./work/lt`.');
    expect(readdirSync(root).sort()).toEqual(['.git', '.local-tickets', 'src', 'work']);
    const work = join(root, 'work');
    expect(readdirSync(work).sort()).toEqual(['AGENTS.md', 'README.md', 'lt', 'projects', 'tickets']);
    const project = join(work, 'projects/main.md');
    expect(readFileSync(project, 'utf8')).toContain('\n# main\n');
    expect(readFileSync(project, 'utf8')).toContain('"title": "main"');
    expect(runCli(['validate'], root).status).toBe(0);
    expect(runCli(['ticket', 'add', 'First task'], root).stdout).toContain('MAIN-0001');

    const files = [
      '.local-tickets', 'work/lt', 'work/README.md', 'work/AGENTS.md',
      'work/projects/main.md', 'work/tickets/.gitkeep', 'work/tickets/main/MAIN-0001.md',
    ];
    const snapshot = () => files.map(file => {
      const path = join(root, file);
      const { mtimeMs, mode, ino } = statSync(path);
      return { mtimeMs, mode, ino, contents: readFileSync(path, 'utf8') };
    });

    const before = snapshot();
    expect(runCli(['init'], root)).toMatchObject({ status: 0, stdout: expect.stringContaining('up to date') });
    expect(snapshot()).toEqual(before);
  });

  test('a clone can validate and create its first ticket without rerunning init', () => {
    const root = mkdtempSync(join(directory, 'source-'));
    const clone = mkdtempSync(join(directory, 'clone-'));
    execFileSync('git', ['init', '-q'], { cwd: root });
    expect(runCli(['init', '--directory', 'planning'], root).status).toBe(0);
    execFileSync('git', ['add', '.local-tickets', 'planning'], { cwd: root });
    execFileSync('git', [
      '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'core.hooksPath=/dev/null',
      'commit', '--no-gpg-sign', '-qm', 'Initialize workspace',
    ], { cwd: root });
    execFileSync('git', ['clone', '-q', root, clone], { cwd: directory });

    const placeholder = join(clone, 'planning/tickets/.gitkeep');
    expect(readFileSync(placeholder, 'utf8')).toBe('');
    expect(runCli(['validate'], clone).status).toBe(0);
    expect(runCli(['ticket', 'add', 'First task'], clone).stdout).toContain('MAIN-0001');

    const ticket = join(clone, 'planning/tickets/main/MAIN-0001.md');
    const archive = join(clone, 'planning/archive/tickets/main/MAIN-0001.md');
    expect(existsSync(ticket)).toBe(true);
    expect(existsSync(join(clone, 'planning/archive'))).toBe(false);
    expect(runCli(['ticket', 'start', 'MAIN-0001'], clone).status).toBe(0);
    expect(runCli(['ticket', 'done', 'MAIN-0001'], clone).status).toBe(0);
    expect(existsSync(ticket)).toBe(false);
    expect(existsSync(archive)).toBe(true);
    // The sole non-closed project is the implicit default and cannot be closed.
    expect(runCli(['project', 'add', 'lab'], clone).status).toBe(0);
    expect(runCli(['project', 'close', 'main'], clone).status).toBe(0);
    expect(existsSync(join(clone, 'planning/projects/main.md'))).toBe(true);
    expect(runCli(['validate'], clone).status).toBe(0);

    writeFileSync(placeholder, 'Keep this directory');
    expect(runCli(['init'], clone).status).toBe(0);
    expect(readFileSync(placeholder, 'utf8')).toBe('Keep this directory');
  });

  test('limits replacement to generated guides and the launcher, including executable mode repairs', () => {
    const root = mkdtempSync(join(directory, 'policies-'));
    const help = runCli(['init', '--help'], root);
    expect(help.stdout).toContain('Approve replacement of lt, AGENTS.md, README.md (repeatable)');
    for (const file of ['tickets/.gitkeep', 'projects/main.md', '.local-tickets']) {
      expect(runCli(['--root', root, 'init', '--replace', file], directory).stderr).toContain('--replace requires');
    }

    expect(runCli(['--root', root, 'init'], directory).status).toBe(0);
    const launcher = join(root, 'work/lt');
    chmodSync(launcher, 0o644);
    expect(runCli(['init'], root).stderr).toContain('--replace lt');
    expect(statSync(launcher).mode & 0o777).toBe(0o644);
    expect(runCli(['init', '--replace', 'lt'], root).status).toBe(0);
    expect(statSync(launcher).mode & 0o777).toBe(0o744);
  });

  test('checks every conflict before writing and replaces only approved generated files', () => {
    const root = mkdtempSync(join(directory, 'conflicts-'));
    const work = join(root, 'planning');
    mkdirSync(work);
    for (const file of ['AGENTS.md', 'planning/AGENTS.md', 'planning/README.md', 'planning/notes']) {
      writeFileSync(join(root, file), 'mine');
    }

    const args = ['--root', root, 'init', '--directory', 'planning', '--replace', 'AGENTS.md'];
    expect(runCli(args, directory)).toMatchObject({ status: 1, stderr: expect.stringContaining('--replace README.md') });
    expect(readFileSync(join(work, 'AGENTS.md'), 'utf8')).toBe('mine');
    expect(existsSync(join(root, '.local-tickets'))).toBe(false);
    expect(existsSync(join(work, 'projects'))).toBe(false);
    expect(runCli([...args, '--replace', 'README.md'], directory).status).toBe(0);
    expect(readFileSync(join(root, 'AGENTS.md'), 'utf8')).toBe('mine');
    expect(readFileSync(join(work, 'notes'), 'utf8')).toBe('mine');
    expect(readFileSync(join(work, 'AGENTS.md'), 'utf8')).toContain('./planning/lt ticket next');
    expect(readFileSync(join(work, 'README.md'), 'utf8')).toContain('./planning/lt project list');
    expect(runCli(['init', '--directory', 'work'], root).status).toBe(1);
    expect(existsSync(join(root, 'work'))).toBe(false);
  });

  test('repairs missing files without changing existing configuration or projects', () => {
    const root = makeMutationWorkspace();
    writeProject(root, 'core');
    const path = join(root, 'work/projects/core.md');
    const original = readFileSync(path, 'utf8');
    const config = readFileSync(join(root, '.local-tickets'), 'utf8');
    writeFileSync(path, 'invalid');
    expect(runCli(['init'], root).status).toBe(1);
    expect(existsSync(join(root, 'work/lt'))).toBe(false);
    writeFileSync(path, original);
    expect(runCli(['init'], root).status).toBe(0);
    expect(readFileSync(path, 'utf8')).toBe(original);
    expect(readdirSync(join(root, 'work/projects'))).toEqual(['core.md']);
    expect(readFileSync(join(root, '.local-tickets'), 'utf8')).toBe(config);
    writeFileSync(join(root, '.local-tickets'), '{}');
    expect(runCli(['init'], root).stderr).toContain('schemaVersion');
  });

  test.each([
    ['--directory', '..'], ['--directory', '/tmp'], ['--directory', 'work/sub'], ['--directory', 'AGENTS.md'],
    ['--embedded', '../elsewhere'], ['--replace', '.local-tickets'], ['--title', ' '], ['--project', '../bad'],
    ['--prefix', 'bad/name'], ['unexpected'],
  ])('rejects invalid input %s %s without writes', (...args) => {
    const root = mkdtempSync(join(directory, 'invalid-'));
    expect(runCli(['--root', root, 'init', ...args], directory).status).toBe(1);
    expect(readdirSync(root)).toEqual([]);
  });

  test.each(['work', 'work/projects', 'work/tickets', 'work/lt'])('rejects an escaping link at %s', file => {
    const root = mkdtempSync(join(directory, 'links-'));
    const outside = mkdtempSync(join(directory, 'outside-'));
    if (file !== 'work') mkdirSync(join(root, 'work'));
    symlinkSync(outside, join(root, file));
    expect(runCli(['--root', root, 'init', '--replace', 'lt'], root).status).toBe(1);
    expect(existsSync(join(root, '.local-tickets'))).toBe(false);
    expect(readdirSync(outside)).toEqual([]);
  });

  test('delegates to PATH from another repository and preserves exit codes', () => {
    const root = mkdtempSync(join(directory, 'path install-'));
    const cwd = makeMutationWorkspace();
    const lt = join(root, 'work/lt');
    expect(runCli(['--root', root, 'init'], cwd).status).toBe(0);
    const env = { PATH: root };
    expect(spawnSync(lt, ['validate'], { cwd, env, encoding: 'utf8' })).toMatchObject({
      status: 127, stderr: expect.stringContaining('local-tickets is unavailable'),
    });
    writeFileSync(join(root, 'local-tickets'), '#!/bin/sh\nexec "$NODE" "$ENTRY" "$@"\n', { mode: 0o755 });
    const options = { cwd, env: { ...env, NODE: execPath, ENTRY: entry }, encoding: 'utf8' as const };
    expect(spawnSync(lt, ['ticket', 'next'], options).status).toBe(2);
    expect(spawnSync(lt, ['ticket', 'add', 'A title with spaces'], options).status).toBe(0);
    expect(spawnSync(lt, ['ticket', 'list', '--ready', '--json'], options).stdout).toContain('A title with spaces');
    expect(readdirSync(join(cwd, 'work/tickets'))).toEqual([]);
  });

  test('forwards grouped commands to an embedded build using the consuming root', () => {
    const root = mkdtempSync(join(directory, 'embedded repo-'));
    const checkout = "tool's $& {{target}} checkout";
    const tool = join(root, checkout);
    mkdirSync(tool);
    execFileSync('git', ['init', '-q'], { cwd: tool });
    const args = ['--root', root, 'init', '--directory', 'tasks', '--embedded', checkout,
      '--project', 'core', '--title', 'Core development', '--prefix', 'DEV'];
    expect(runCli(args, tool).status).toBe(0);
    const lt = join(root, 'tasks/lt');
    expect(readFileSync(lt, 'utf8')).not.toContain(root);
    expect(readFileSync(join(root, 'tasks/projects/core.md'), 'utf8')).toContain('\n# Core development\n');
    const options = { cwd: directory, encoding: 'utf8' as const };
    expect(spawnSync(lt, ['validate'], options).stderr).toContain('npm run build');
    symlinkSync(join(directory, 'dist'), join(tool, 'dist'));
    expect(spawnSync(lt, ['ticket', 'add', 'Embedded task'], options).status).toBe(0);
    expect(spawnSync(lt, ['ticket', 'list', '--ready', '--json'], options).stdout).toContain('DEV-0001');
    expect(runCli(args, tool).stdout).toContain('up to date');
    expect(spawnSync(lt, ['init'], options).stdout).toContain('up to date');
    const embedded = readFileSync(lt, 'utf8');
    writeFileSync(lt, embedded + '# edited\n');
    expect(runCli(['init'], root).stderr).toContain('--replace lt');
    expect(runCli(['init', '--replace', 'lt'], root).status).toBe(0);
    expect(readFileSync(lt, 'utf8')).toContain('exec local-tickets');
    expect(runCli(['ticket', 'list', '--ready'], root).stdout).toContain('DEV-0001');
  });
});

describe('installation portability', () => {
  let source: string;
  let bin: string;
  const checkout = 'tools/local-tickets';

  beforeAll(() => {
    source = mkdtempSync(join(directory, 'external tool-'));
    git(source, 'init', '-q');
    copyFileSync(join(directory, 'package.json'), join(source, 'package.json'));
    cpSync(join(directory, 'dist'), join(source, 'dist'), { recursive: true });
    const cli = join(source, 'dist/cli.js');
    execFileSync(execPath, [cli, '--root', source, 'init', '--project', 'tool']);
    execFileSync(execPath, [cli, '--root', source, 'ticket', 'add', 'Tool task']);
    git(source, 'add', '.');
    git(source, '-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-qm', 'CLI fixture');

    bin = mkdtempSync(join(directory, 'bin-'));
    symlinkSync(join(source, 'dist/cli.js'), join(bin, 'local-tickets'));
    symlinkSync(execPath, join(bin, 'node'));
  });

  test.each(['submodule', 'clone'])('targets the parent from a nested %s', (installation) => {
    const root = makeConsumer();
    const tool = join(root, checkout);
    if (installation === 'submodule') {
      git(root, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', source, checkout);
    } else {
      writeFileSync(join(root, '.gitignore'), '/' + checkout + '/\n');
      git(root, 'clone', '-q', source, checkout);
    }

    expect(statSync(join(tool, '.git')).isFile()).toBe(installation === 'submodule');
    const before = gitFiles(root);
    const cli = join(tool, 'dist/cli.js');
    const lt = join(root, 'work/lt');
    invoke(cli, tool, '--root', root, 'init', '--embedded', checkout);
    expect(json(lt, root, 'ticket', 'add', 'Parent task')).toMatchObject({ id: 'MAIN-0001' });
    expect(json(lt, tool, 'ticket', 'next')).toMatchObject({ title: 'Parent task' });
    expect(json(lt, tool, 'ticket', 'start', 'MAIN-0001')).toMatchObject({ status: 'doing' });
    expect(json(cli, tool, '--root', root, 'ticket', 'done', 'MAIN-0001')).toMatchObject({ status: 'done' });
    expect(json(cli, tool, 'ticket', 'next')).toMatchObject({ title: 'Tool task' });
    expect(json(lt, tool, 'validate')).toMatchObject({ valid: true, tickets: 1 });
    expect(git(tool, 'status', '--porcelain')).toBe('');
    expect(gitFiles(root)).toEqual(before);
  });

  test('uses the caller’s workspace or explicit root with a separate checkout', () => {
    const root = makeConsumer();
    const cli = join(source, 'dist/cli.js');
    const child = join(root, 'src');
    mkdirSync(child);
    const before = gitFiles(root);
    invoke(cli, child, 'init');
    expect(json(cli, root, 'ticket', 'add', 'Consumer task')).toMatchObject({ id: 'MAIN-0001' });
    expect(json(cli, child, 'ticket', 'list')).toMatchObject([{ title: 'Consumer task' }]);
    expect(json(cli, child, 'ticket', 'start', 'MAIN-0001')).toMatchObject({ status: 'doing' });
    expect(json(cli, source, '--root', root, 'ticket', 'show', 'MAIN-0001')).toMatchObject({ status: 'doing' });
    expect(json(cli, source, '--root', root, 'ticket', 'done', 'MAIN-0001')).toMatchObject({ status: 'done' });
    expect(json(cli, root, 'validate')).toMatchObject({ valid: true, tickets: 1 });
    expect(git(source, 'status', '--porcelain')).toBe('');
    expect(gitFiles(root)).toEqual(before);
  });

  test('switches a populated workspace from submodule to PATH and back', () => {
    const root = makeConsumer();
    git(root, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', source, checkout);
    const before = gitFiles(root);
    const tool = join(root, checkout);
    const lt = join(root, 'tasks/lt');
    invoke(join(tool, 'dist/cli.js'), root, 'init', '--directory', 'tasks', '--embedded', checkout);
    expect(json(lt, source, 'ticket', 'add', 'First')).toMatchObject({ id: 'MAIN-0001' });
    expect(json(lt, source, 'ticket', 'add', 'Second')).toMatchObject({ id: 'MAIN-0002' });
    json(lt, source, 'ticket', 'block', 'MAIN-0002', '--on', 'MAIN-0001');
    expect(json(lt, source, 'project', 'add', 'lab')).toMatchObject({ id: 'lab' });

    const embedded = readFileSync(lt);
    const initial = workspaceFiles(root);
    invoke(lt, source, 'init', '--replace', 'lt');
    expect(readFileSync(lt, 'utf8')).toContain('exec local-tickets');
    expect(workspaceFiles(root)).toEqual(initial);
    expect(json(lt, source, 'validate')).toMatchObject({ valid: true, projects: 2, tickets: 2 });
    expect(json(lt, source, 'project', 'show', 'lab')).toMatchObject({ id: 'lab' });
    expect(json(lt, source, 'ticket', 'next')).toMatchObject({ id: 'MAIN-0001' });
    expect(json(lt, source, 'ticket', 'start', 'MAIN-0001')).toMatchObject({ status: 'doing' });
    expect(json(lt, source, 'ticket', 'done', 'MAIN-0001')).toMatchObject({ status: 'done' });

    const updated = workspaceFiles(root);
    invoke(lt, source, 'init', '--embedded', checkout, '--replace', 'lt');
    expect(readFileSync(lt)).toEqual(embedded);
    expect(workspaceFiles(root)).toEqual(updated);
    expect(json(lt, source, 'validate')).toMatchObject({ valid: true, projects: 2, tickets: 2 });
    expect(json(lt, source, 'project', 'list', '--all')).toMatchObject([{ id: 'lab' }, { id: 'main' }]);
    expect(json(lt, source, 'ticket', 'next')).toMatchObject({ id: 'MAIN-0002', blockedBy: ['MAIN-0001'] });
    expect(git(source, 'status', '--porcelain')).toBe('');
    expect(git(tool, 'status', '--porcelain')).toBe('');
    expect(gitFiles(root)).toEqual(before);
  });

  function makeConsumer() {
    const root = mkdtempSync(join(directory, 'consumer-'));
    git(root, 'init', '-q');
    return root;
  }

  function git(cwd: string, ...args: string[]) {
    return execFileSync('git', args, {
      cwd, encoding: 'utf8',
      env: { PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
    });
  }

  function json(executable: string, cwd: string, ...args: string[]): unknown {
    return JSON.parse(invoke(executable, cwd, ...args, '--json'));
  }

  function invoke(executable: string, cwd: string, ...args: string[]) {
    const { status, stderr, stdout } = spawnSync(executable, args, {
      cwd, encoding: 'utf8', env: { PATH: bin + ':' + process.env.PATH },
    });
    expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
    return stdout;
  }

  function gitFiles(root: string) {
    return ['.git/config', '.git/info/exclude', '.git/index', '.gitignore', '.gitmodules'].map(file => {
      const path = join(root, file);
      return existsSync(path) ? readFileSync(path) : undefined;
    });
  }

  function workspaceFiles(root: string) {
    const tasks = join(root, 'tasks');
    const files = readdirSync(tasks, { recursive: true, encoding: 'utf8' })
      .filter(file => file !== 'lt' && statSync(join(tasks, file)).isFile())
      .sort();
    return {
      config: readFileSync(join(root, '.local-tickets')),
      files: files.map(file => [file, readFileSync(join(tasks, file))]),
    };
  }
});

function runCli(args: string[], cwd: string) {
  const { status, stdout, stderr } = spawnSync(execPath, [entry, ...args], { cwd, encoding: 'utf8' });
  return { status, stdout, stderr };
}

function makeWorkspace(root: string) {
  mkdirSync(join(root, 'work', 'projects'), { recursive: true });
  mkdirSync(join(root, 'work', 'tickets'), { recursive: true });
  writeFileSync(join(root, '.local-tickets'), '{"schemaVersion":1,"directory":"work"}');
}

function makeMutationWorkspace() {
  const root = mkdtempSync(join(directory, 'mutation-'));
  makeWorkspace(root);
  return root;
}

function addProjectArchive(root: string): string {
  configureRetention(root, { tickets: { strategy: 'archive' }, projects: { strategy: 'archive' } });
  const path = join(root, 'work', 'archive', 'projects');
  mkdirSync(path, { recursive: true });
  return path;
}

function configureRetention(root: string, retention: object): void {
  writeFileSync(join(root, '.local-tickets'), JSON.stringify({
    schemaVersion: 1,
    directory: 'work',
    retention,
  }));
}

function writeProject(workspace: string, id: string, fields: Record<string, unknown> = {}) {
  const metadata = { id, title: id, status: 'active', identifiers: { prefix: id.toUpperCase() }, createdAt, ...fields };
  writeFileSync(join(workspace, 'work', 'projects', `${id}.md`), metadataComment('local-tickets-project', metadata));
}

function writeTicket(
  workspace: string,
  project: string,
  id: string,
  fields: Record<string, unknown> = {},
  markdown = '',
) {
  const metadata = { id, title: id, project, status: 'open', priority: 0, blockedBy: [], createdAt, ...fields };
  writeFileSync(join(workspace, 'work', 'tickets', `${id}.md`), metadataComment('local-tickets', metadata) + markdown);
}

function metadataComment(marker: string, metadata: Record<string, unknown>): string {
  return `<!-- ${marker}\n${JSON.stringify(metadata).replaceAll('-->', '--\\u003e')}\n-->`;
}
