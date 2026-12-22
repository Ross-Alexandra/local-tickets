import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execPath } from 'node:process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, test } from '@jest/globals';

const require = createRequire(import.meta.url);
const repo = fileURLToPath(new URL('..', import.meta.url));
let directory: string;
let entry: string;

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
}, 35_000);

afterAll(() => {
  if (directory) rmSync(directory, { recursive: true, force: true });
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
