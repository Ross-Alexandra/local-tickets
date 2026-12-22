import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';

const spawnSync = jest.fn(() => ({ status: 0, stdout: '', stderr: '' }));
jest.unstable_mockModule('node:child_process', () => ({ spawnSync }));

const { resolveProjectRoot } = await import('./index.ts');

let cwd: string;
let missing: string;

beforeEach(() => {
  cwd = realpathSync(mkdtempSync(join(tmpdir(), 'local-tickets-root-')));
  missing = join(cwd, 'missing');
  spawnSync.mockReset();
});

afterEach(() => {
  rmSync(cwd, { recursive: true, force: true });
});

it.each([
  { label: '--root', options: () => ({ cwd, root: 'missing' }) },
  { label: 'Working directory', options: () => ({ cwd: missing }) },
  { label: 'Git worktree root', options: () => ({ cwd }) },
])('names the $label and retains the filesystem cause', ({ label, options }) => {
  spawnSync.mockReturnValue({ status: 0, stdout: `${missing}\n`, stderr: '' });

  expect(() => resolveProjectRoot(options())).toThrow(expect.objectContaining({
    message: `${label} ${JSON.stringify(missing)} must point to an accessible directory.`,
    cause: expect.objectContaining({
      name: 'DirectoryAccessError',
      cause: expect.objectContaining({ code: 'ENOENT' }),
    }),
  }));
});

it('keeps a Git discovery failure separate from directory validation', () => {
  spawnSync.mockReturnValue({ status: 128, stdout: '', stderr: 'not a git repository' });

  expect(() => resolveProjectRoot({ cwd }))
    .toThrow(/Cannot determine a project root.*Git reported: not a git repository/u);
});
