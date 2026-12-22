import { describe, expect, it } from '@jest/globals';
import { buildProjectCatalog, parseProject, resolveTicketCreationProject, type StoredProject } from './index.ts';

const createdAt = '2026-12-21T18:00:00Z';

function project(id: string, overrides: Record<string, unknown> = {}, archived = false): StoredProject {
  const metadata = {
    id, title: id, status: 'active', identifiers: { prefix: id.toUpperCase() }, createdAt, ...overrides,
  };

  const document = `<!-- local-tickets-project\n${JSON.stringify(metadata)}\n-->\n`;
  const directory = archived ? 'work/archive/projects' : 'work/projects';

  return { ...parseProject(document, `${directory}/${id}.md`), archived };
}

describe('buildProjectCatalog', () => {
  it('rejects duplicate IDs in proposed records with both paths', () => {
    const core = project('core');
    const archive = project('core', { status: 'closed', closedAt: createdAt }, true);

    expect(() => buildProjectCatalog([core, archive])).toThrow(
      'Duplicate project ID "core" in "work/projects/core.md" and "work/archive/projects/core.md".',
    );
  });

  it('rejects shared prefixes across strategies and archive locations, including the implicit LT prefix', () => {
    const core = project('core', { identifiers: {} });
    const archive = project('old', {
      status: 'closed', closedAt: createdAt, identifiers: { strategy: 'numeric', prefix: 'LT' },
    }, true);

    expect(() => buildProjectCatalog([core, archive])).toThrow(
      'Duplicate identifiers.prefix "LT" for project "core" at "work/projects/core.md" and project "old" at "work/archive/projects/old.md".',
    );
  });

  it('identifies both files when multiple projects claim the default', () => {
    const core = project('core', { default: true });
    const lab = project('lab', { default: true, status: 'planned' });

    expect(() => buildProjectCatalog([core, lab])).toThrow(
      'Multiple default projects: project "core" at "work/projects/core.md" and project "lab" at "work/projects/lab.md".',
    );
  });

  it.each([false, true])('rejects a closed default (archived: %s)', archived => {
    const closed = project('old', { status: 'closed', closedAt: createdAt, default: true }, archived);

    expect(() => buildProjectCatalog([closed])).toThrow('cannot be the default');
  });

  it('rejects a non-closed project in the archive', () => {
    expect(() => buildProjectCatalog([project('core', {}, true)])).toThrow(
      'Archived project "core" at "work/archive/projects/core.md" must be closed.',
    );
  });
});

describe('resolveTicketCreationProject', () => {
  it('infers a sole non-closed project and keeps closed projects indexed', () => {
    const core = project('core');
    const archive = project('old', { status: 'closed', closedAt: createdAt }, true);
    const catalog = buildProjectCatalog([archive, core]);

    expect(catalog.byId.get('old')).toBe(archive);
    expect(resolveTicketCreationProject(catalog)).toBe(core);
    expect(() => resolveTicketCreationProject(catalog, 'old')).toThrow('Reopen the project first.');
  });

  it('uses an explicit default independently of input order and honors a project override', () => {
    const core = project('core');
    const lab = project('lab', { default: true });

    expect(resolveTicketCreationProject(buildProjectCatalog([core, lab]))).toBe(lab);
    expect(resolveTicketCreationProject(buildProjectCatalog([lab, core]))).toBe(lab);
    expect(resolveTicketCreationProject(buildProjectCatalog([lab, core]), 'core')).toBe(core);
  });

  it('requires a project when there are multiple non-closed projects and no default', () => {
    const catalog = buildProjectCatalog([project('lab', { status: 'planned' }), project('core')]);

    expect(() => resolveTicketCreationProject(catalog)).toThrow('Specify --project. Available project IDs: "core", "lab".');
    expect(() => resolveTicketCreationProject(catalog, 'missing')).toThrow('Unknown --project "missing".');
  });

  it('rejects planned creation targets reached by inference, default, or explicit selection', () => {
    const planned = buildProjectCatalog([project('lab', { status: 'planned' })]);
    const defaulted = buildProjectCatalog([project('core'), project('lab', { status: 'planned', default: true })]);

    expect(() => resolveTicketCreationProject(planned)).toThrow('Start the project first.');
    expect(() => resolveTicketCreationProject(defaulted)).toThrow('Start the project first.');
    expect(() => resolveTicketCreationProject(defaulted, 'lab')).toThrow('Start the project first.');
  });

  it('reports when there are no non-closed projects', () => {
    const catalog = buildProjectCatalog([project('old', { status: 'closed', closedAt: createdAt })]);

    expect(() => resolveTicketCreationProject(catalog)).toThrow('No non-closed project exists.');
  });
});
