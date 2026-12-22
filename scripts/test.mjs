import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { execPath } from 'node:process';

const require = createRequire(import.meta.url);

// Enable the VM modules Jest needs for ESM tests in the child process.
const result = spawnSync(
  execPath,
  ['--experimental-vm-modules', require.resolve('jest/bin/jest'), ...process.argv.slice(2)],
  { stdio: 'inherit' },
);

if (result.error) throw result.error;

process.exitCode = result.status ?? 1;
