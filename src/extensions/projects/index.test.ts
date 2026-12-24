import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { loadProjectContext } from '../config/index.ts';
import { loadProjectCatalog, loadProjects, parseProject } from './index.ts';

const metadata = {
  id: 'core',
  title: 'Core implementation',
  status: 'active',
  default: true,
  priorityAdjustment: 0,
  identifiers: { strategy: 'sequential', prefix: 'CORE', padding: 4 },
  createdAt: '2026-12-21T18:00:00Z',
};
const source = 'work/projects/core.md';
const body = '\n\n# Core implementation\n\nImplement the main Local Tickets workflows.\n';

function document(fields: Record<string, unknown> = {}, markdown = body): string {
  return `<!-- local-tickets-project\n${JSON.stringify({ ...metadata, ...fields })}\n-->${markdown}`;
}

describe('parseProject', () => {
  it('parses the RFC example', () => {
    expect(parseProject(document(), source)).toEqual({ ...metadata, sourcePath: source, body });
  });

  it.each(['\r\n\r\nNo heading.\r\n', '\n# Different heading\n', ''])('preserves the body %j', markdown => {
    const text = '\uFEFF' + document({}, markdown).replace('project\n', 'project\r\n');
    expect(parseProject(text, source)).toMatchObject({ title: metadata.title, body: markdown });
  });

  it('defaults omitted values and supports planned projects', () => {
    const text = document({ status: 'planned', default: undefined, priorityAdjustment: undefined, identifiers: {} });
    expect(parseProject(text, source)).toMatchObject({
      status: 'planned', default: false, priorityAdjustment: 0,
      identifiers: { strategy: 'sequential', prefix: 'LT', padding: 4 },
    });
  });

  it.each(['numeric', 'alphanumeric'])('supports %s identifiers and closed projects', strategy => {
    const closedAt = '2028-02-29T08:00:00-08:00';
    const text = document({ status: 'closed', closedAt, priorityAdjustment: -2, identifiers: { strategy, prefix: 'EXP' } });
    expect(parseProject(text, source)).toMatchObject({
      status: 'closed', closedAt, priorityAdjustment: -2, identifiers: { strategy, prefix: 'EXP', length: 6 },
    });
  });

  it.each([
    [body, 'Expected a leading'],
    ['<!-- local-tickets-project\n{}', 'Unterminated'],
    ['<!-- local-tickets-project\n{"id":1,}\n-->', 'Invalid metadata JSON'],
    ['<!-- local-tickets-project\n[]\n-->', 'Metadata must be a JSON object'],
    [document({ status: 'closed' }), 'closedAt is required'],
  ])('reports malformed documents with their source', (text, message) => {
    expect(() => parseProject(text, source)).toThrow(`"${source}". ${message}`);
  });

  it.each([
    [{ id: ' ' }, 'id'],
    [{ title: undefined }, 'title'],
    [{ title: ' \t' }, 'title'],
    [{ title: 42 }, 'title'],
    [{ status: 'done' }, 'status'],
    [{ default: null }, 'default'],
    [{ priorityAdjustment: 1.5 }, 'priorityAdjustment'],
    [{ createdAt: '2026-02-29T18:00:00Z' }, 'createdAt'],
    [{ closedAt: '2026-12-21' }, 'closedAt'],
    [{ identifiers: undefined }, 'identifiers'],
    [{ identifiers: { strategy: 'unknown' } }, 'identifiers.strategy'],
    [{ identifiers: { prefix: '' } }, 'identifiers.prefix'],
    [{ identifiers: { padding: 0 } }, 'identifiers.padding'],
    [{ identifiers: { length: 5 } }, 'identifiers.length'],
    [{ identifiers: { strategy: 'numeric', padding: 5 } }, 'identifiers.padding'],
    [{ identifiers: { strategy: 'numeric', length: '5' } }, 'identifiers.length'],
    [{ identifiers: { strategy: 'alphanumeric', padding: 5 } }, 'identifiers.padding'],
    [{ identifiers: { strategy: 'alphanumeric', length: 0 } }, 'identifiers.length'],
  ])('rejects invalid settings %j', (fields, field) => {
    expect(() => parseProject(document(fields), source)).toThrow(`"${source}". ${field} `);
  });

  it('rejects unrecognized identifier settings', () => {
    expect(() => parseProject(document({ identifiers: { randomLength: 5 } }), source))
      .toThrow('identifiers contains unsupported field "randomLength".');
  });
});

describe('project store', () => {
  let root: string;
  let active: string;
  let archive: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'local-tickets-projects-'));
    active = join(root, 'tracking', 'projects');
    archive = join(root, 'tracking', 'history');
    mkdirSync(active, { recursive: true });
    writeFileSync(join(root, '.local-tickets'), JSON.stringify({
      schemaVersion: 1, directory: 'tracking', retention: { projects: { strategy: 'archive', directory: 'history' } },
    }));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('loads only direct Markdown files in deterministic order with their locations', () => {
    mkdirSync(archive);
    mkdirSync(join(active, 'nested.md'));
    writeFileSync(join(active, 'nested.md', 'ignored.md'), 'ignored');
    writeFileSync(join(archive, 'ignored.txt'), 'ignored');
    for (const directory of [active, archive]) {
      const label = directory === active ? 'regular' : 'archived';
      for (const name of ['z', 'a']) {
        writeFileSync(join(directory, `${name}.md`), document({
          id: `${label}-${name}`, status: 'closed', closedAt: metadata.createdAt,
        }));
      }
    }

    expect(loadProjects(loadProjectContext({ root }))).toMatchObject([
      { id: 'regular-a', archived: false, sourcePath: join(active, 'a.md'), status: 'closed' },
      { id: 'regular-z', archived: false, sourcePath: join(active, 'z.md') },
      { id: 'archived-a', archived: true, sourcePath: join(archive, 'a.md') },
      { id: 'archived-z', archived: true, sourcePath: join(archive, 'z.md') },
    ]);
  });

  it('accepts an archive that has yet to be created', () => {
    writeFileSync(join(active, 'core.md'), document());
    expect(loadProjects(loadProjectContext({ root }))).toMatchObject([{ id: 'core', archived: false }]);
  });

  it('reports the source of a malformed archived file', () => {
    mkdirSync(archive);
    const path = join(archive, 'bad.md');
    writeFileSync(path, 'missing metadata');
    expect(() => loadProjects(loadProjectContext({ root }))).toThrow(`Invalid project at "${path}"`);
  });

  it.each(['regular', 'archive', 'across both'])('rejects duplicate IDs in %s directories', location => {
    mkdirSync(archive);
    const first = join(location === 'archive' ? archive : active, 'a.md');
    const second = join(location === 'regular' ? active : archive, 'z.md');
    writeFileSync(first, document());
    writeFileSync(second, document());
    expect(() => loadProjects(loadProjectContext({ root }))).toThrow(
      `Duplicate project ID "core" in "${first}" and "${second}".`,
    );
  });

  it('reports an earlier duplicate ID before parsing a later malformed file', () => {
    const first = join(active, 'a.md');
    const duplicate = join(active, 'b.md');
    writeFileSync(first, document());
    writeFileSync(duplicate, document());
    writeFileSync(join(active, 'c.md'), 'missing metadata');

    expect(() => loadProjects(loadProjectContext({ root }))).toThrow(
      `Duplicate project ID "core" in "${first}" and "${duplicate}".`,
    );
  });

  it('loads a validated catalog with archive history and an inferred default', () => {
    mkdirSync(archive);
    const regularPath = join(active, 'core.md');
    const archivePath = join(archive, 'old.md');
    writeFileSync(regularPath, document({ default: false }));
    writeFileSync(archivePath, document({
      id: 'old', status: 'closed', closedAt: metadata.createdAt, default: false, identifiers: { prefix: 'OLD' },
    }));

    const catalog = loadProjectCatalog(loadProjectContext({ root }));

    expect(catalog.defaultProject).toMatchObject({ id: 'core', sourcePath: regularPath });
    expect(catalog.byId.get('old')).toMatchObject({ archived: true, sourcePath: archivePath });
  });

  it('rejects a prefix collision when loading a catalog from regular and archive directories', () => {
    mkdirSync(archive);
    const regularPath = join(active, 'core.md');
    const archivePath = join(archive, 'old.md');
    writeFileSync(regularPath, document({ default: false }));
    writeFileSync(archivePath, document({
      id: 'old', status: 'closed', closedAt: metadata.createdAt, default: false,
    }));

    expect(() => loadProjectCatalog(loadProjectContext({ root }))).toThrow(
      `Duplicate identifiers.prefix "CORE" for project "core" at ${JSON.stringify(regularPath)} and project "old" at ${JSON.stringify(archivePath)}.`,
    );
  });
});
