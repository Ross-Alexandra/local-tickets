import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'local-tickets-package-'));
try {
  execFileSync('npm', ['pack', '--loglevel=warn', '--pack-destination', root], { stdio: ['ignore', 'ignore', 'inherit'] });
  const [filename] = readdirSync(root);
  const archive = join(root, filename);
  checkContents(archive);
  installAndRun(archive);
  console.log(`Verified ${filename} on ${process.version}`);
} finally {
  rmSync(root, { recursive: true, force: true });
}

function checkContents(archive) {
  const listing = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' });
  const paths = new Set(listing.trim().split('\n'));
  for (const path of paths) {
    if (['package/package.json', 'package/README.md', 'package/LICENSE.md'].includes(path)) continue;
    assert.match(path, /^package\/dist\/.+\.(js|js\.map|template)$/u);
    if (path.endsWith('.js')) assert.ok(paths.has(`${path}.map`), `Missing map for ${path}`);
  }

  for (const file of readdirSync('dist', { recursive: true })) {
    if (file.endsWith('.js') || file.endsWith('.template')) {
      assert.ok(paths.has(`package/dist/${file}`), `Missing build output: ${file}`);
    }
  }

  const license = execFileSync('tar', ['-xOzf', archive, 'package/LICENSE.md']);
  assert.deepEqual(license, readFileSync('LICENSE.md'));
}

function installAndRun(archive) {
  writeFileSync(join(root, 'package.json'), '{"private":true}');
  execFileSync('npm', ['install', '--offline', '--ignore-scripts', '--omit=dev', '--no-audit', '--no-fund', archive],
    { cwd: root, stdio: 'inherit' });

  const modules = join(root, 'node_modules');
  const metadata = JSON.parse(readFileSync(join(modules, 'local-tickets/package.json'), 'utf8'));
  assert.equal(metadata.version, JSON.parse(readFileSync('package.json', 'utf8')).version);
  assert.equal(metadata.license, 'SUL-1.0');
  assert.deepEqual(metadata.bin, { 'local-tickets': 'dist/cli.js' });
  for (const key of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.deepEqual(metadata[key] ?? {}, {});
  }

  const cwd = join(root, 'consumer');
  mkdirSync(cwd);
  const env = { PATH: [join(modules, '.bin'), dirname(process.execPath), '/usr/bin', '/bin'].join(':') };
  const options = { cwd, env, encoding: 'utf8' };
  execFileSync('git', ['init', '--quiet'], options);
  assert.equal(execFileSync('local-tickets', ['version'], options), `${metadata.version}\n`);
  execFileSync('local-tickets', ['init'], options);

  const run = (...args) => JSON.parse(execFileSync('./work/lt', [...args, '--json'], options));
  assert.deepEqual(run('validate'), { valid: true, projects: 1, tickets: 0, pendingRetention: [] });
  const first = run('ticket', 'add', 'First task');
  assert.equal(first.id, 'MAIN-0001');
  assert.deepEqual(run('ticket', 'list', '--ready'), [first]);
  assert.deepEqual(run('ticket', 'next'), first);
  assert.equal(run('ticket', 'start', first.id).status, 'doing');
  assert.equal(run('ticket', 'done', first.id).status, 'done');
  assert.deepEqual(run('ticket', 'list', '--ready'), []);
  assert.deepEqual(run('validate'), { valid: true, projects: 1, tickets: 1, pendingRetention: [] });
}
