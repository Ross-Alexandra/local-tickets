import { chmodSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { argv } from 'node:process';

const output = argv[2] ?? join(import.meta.dirname, '../dist');
const templates = 'extensions/initialization/templates';
cpSync(join(import.meta.dirname, '../src', templates), join(output, templates), { recursive: true });
chmodSync(join(output, 'cli.js'), 0o755);
