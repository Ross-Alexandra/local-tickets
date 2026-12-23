import { expect, jest, test } from '@jest/globals';
import { ArgumentResultKind, defineCommand, type Command } from './commands/command.ts';

import { createHelpCommand } from './commands/help/index.ts';
import { versionCommand } from './commands/version/index.ts';

async function capture(args: string[], commands: ReadonlyMap<string, Command> = new Map()) {
  let stdout = '';
  let stderr = '';

  const fakeProcess = {
    argv: ['node', 'local-tickets', ...args],
    stdout: { write: (text: string) => { stdout += text; } },
    stderr: { write: (text: string) => { stderr += text; } },
    exitCode: undefined as number | undefined,
  };

  const registry = new Map(commands);
  registry.set('version', versionCommand);
  registry.set('help', createHelpCommand(registry));

  jest.resetModules();
  jest.unstable_mockModule('node:process', () => ({ default: fakeProcess }));
  jest.unstable_mockModule('./commands/index.ts', () => ({ commands: registry }));

  try {
    await import('./cli.ts');
    return { status: fakeProcess.exitCode, stdout, stderr };
  } finally {
    jest.unstable_unmockModule('node:process');
    jest.unstable_unmockModule('./commands/index.ts');
    jest.resetModules();
  }
}

test.each([
  { args: [] },
  { args: ['--help'] },
  { args: ['-h'] },
  { args: ['--root', 'workspace', '--help'] },
])('shows usage for $args', async ({ args }) => {
  expect(await capture(args)).toEqual({ status: 0, stdout: expect.stringContaining('Usage:'), stderr: '' });
});

test.each(['version', '--version', '-v'])('dispatches %s to version output', async (option) => {
  expect(await capture([option])).toEqual({ status: 0, stderr: '', stdout: expect.stringMatching(/^\d+\.\d+\.\d+\n$/) });
});

test.each([
  { args: ['missing'], message: 'Unknown command' },
  { args: ['--help', 'missing'], message: 'Unknown command' },
  { args: ['--version', 'missing'], message: '--version takes no command' },
  { args: ['--bogus'], message: '--bogus' },
  { args: ['--root'], message: '--root' },
  { args: ['--root', '--help'], message: '--root' },
  { args: ['--root='], message: '--root' },
  { args: ['--help', '--version'], message: '--help or --version' },
])('rejects $args', async ({ args, message }) => {
  expect(await capture(args)).toEqual({ status: 1, stdout: '', stderr: expect.stringContaining(message) });
});

// Exercise typed dispatch without adding a public command.
const echo = defineCommand({
  description: 'Repeat a message',
  parseArguments(args) {
    const [option, message, ...remaining] = args;
    if (option !== '--message' || message === undefined || remaining.length !== 0) {
      return { kind: ArgumentResultKind.error, text: 'Expected --message followed by a value.' };
    }

    return { kind: ArgumentResultKind.parsed, values: { message } };
  },
  run({ message }, { root, io }) {
    io.stdout(`${root ?? '.'}: ${message}\n`);
    io.stderr('Echo diagnostic\n');
    return 7;
  },
});

const registry = new Map([['echo', echo]]);

test('passes command-local arguments and I/O through and returns the handler status', async () => {
  expect(await capture(['--root', 'workspace', 'echo', '--message', 'hello'], registry))
    .toEqual({ status: 7, stdout: 'workspace: hello\n', stderr: 'Echo diagnostic\n' });
});

test('returns command argument validation errors', async () => {
  expect(await capture(['echo', '--message'], registry))
    .toEqual({
      status: 1,
      stdout: '',
      stderr: 'local-tickets: Expected --message followed by a value.\nRun local-tickets --help for usage.\n',
    });
});

test('aligns registered command descriptions in global help', async () => {
  const helpRegistry = new Map(registry);
  helpRegistry.set('repeat', echo);

  expect(await capture(['--help'], helpRegistry))
    .toEqual({
      status: 0,
      stderr: '',
      stdout: expect.stringContaining('Commands:\n  echo     Repeat a message\n  repeat   Repeat a message\n'),
    });
});

test.each([['echo', '--help'], ['--help', 'echo'], ['help', 'echo']])(
  'shows command help for %j',
  async (...args) => {
    expect(await capture(args, registry)).toEqual({
      status: 0,
      stdout: 'Usage: local-tickets echo\n\nRepeat a message\n',
      stderr: '',
    });
  },
);
