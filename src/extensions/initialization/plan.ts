import { lstatSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import {
  loadProjectContext, resolveWorkspaceDirectory, SCHEMA_VERSION, type ProjectContext,
} from '../config/index.ts';
import { buildProjectCatalog, loadProjects, parseProject, ProjectStatus, serializeNewProject } from '../projects/index.ts';
import { buildTicketGraph, loadTickets } from '../tickets/index.ts';
import { WORKSPACE_MANIFEST } from './config.ts';
import { shellPath } from './launcher.ts';
import { renderGeneratedFile } from './templates.ts';
import {
  FilePolicy, type FileChange, type GeneratedFile, type InitializationOptions, type InitializationPlan,
  type InitialProjectFile, type ManifestFile, type TemplateContext,
} from './types.ts';

/** Inspect all destinations and validate the resulting workspace before any writes. */
export function planInitialization(options: InitializationOptions, root?: string): InitializationPlan {
  const context = loadProjectContext(root === undefined ? {} : { root }, options.directory);
  const { directory } = context;
  if (options.directory !== undefined && resolveWorkspaceDirectory(context.root, options.directory) !== directory) {
    throw new Error('--directory conflicts with the existing workspace configuration.');
  }

  const workspace = relative(context.root, directory).split(sep).join('/');
  const reserved = ['agents.md', '.git', WORKSPACE_MANIFEST.files.configuration.path];
  if (reserved.includes(workspace.split('/')[0]?.toLowerCase() ?? '')) {
    throw new Error(`Reserved workspace path ${workspace}.`);
  }

  const directories = WORKSPACE_MANIFEST.directories.map(key => context[key]).filter(path => {
    const existing = lstatSync(path, { throwIfNoEntry: false });
    if (existing && !existing.isDirectory()) throw new Error(`Expected a regular directory at ${path}.`);

    return !existing;
  });

  const templateContext: TemplateContext = {
    workspace,
    launcher: shellPath(`./${workspace}/${WORKSPACE_MANIFEST.files.launcher.path}`),
    embedded: options.embedded,
  };

  const files: FileChange[] = [];
  for (const file of Object.values(WORKSPACE_MANIFEST.files)) {
    const change = planFile(file, context, templateContext, options);
    if (change) files.push(change);
  }

  return { workspace, directories, files };
}

function planFile(
  file: ManifestFile, context: ProjectContext, templateContext: TemplateContext, options: InitializationOptions,
): FileChange | undefined {
  switch (file.policy) {
    case FilePolicy.createOrValidate: {
      // loadProjectContext already validated the existing root configuration.
      const path = join(context.root, file.path);
      if (lstatSync(path, { throwIfNoEntry: false })) return undefined;

      const settings = { schemaVersion: SCHEMA_VERSION, directory: options.directory ?? WORKSPACE_MANIFEST.defaultDirectory };
      return { path, contents: JSON.stringify(settings, null, 2) + '\n' };
    }
    case FilePolicy.seedProject:
      return planProject(file, context, options);
    case FilePolicy.createIfMissing: {
      const path = join(context[file.directory], file.path);
      if (lstatSync(path, { throwIfNoEntry: false })) return undefined;

      return { path, contents: file.contents };
    }
    case FilePolicy.replaceWithApproval:
      return planGeneratedFile(file, context.directory, templateContext, options.replace);
  }
}

function planProject(
  file: InitialProjectFile, context: ProjectContext, options: InitializationOptions,
): FileChange | undefined {
  const projects = [...loadProjects(context, { allowMissing: true })];
  let change: FileChange | undefined;
  if (projects.length === 0) {
    const id = options.project;
    const filename = file.filename(id);
    if (filename === undefined) throw new Error(`Invalid project ID ${id}.`);

    const path = join(context[file.directory], filename);
    if (lstatSync(path, { throwIfNoEntry: false })) throw new Error(`Project destination already exists at ${path}.`);

    const contents = serializeNewProject({ ...options, id, createdAt: new Date().toISOString() }, ProjectStatus.active);
    projects.push({ ...parseProject(contents, path), archived: false });
    change = { path, contents };
  }

  const catalog = buildProjectCatalog(projects);
  buildTicketGraph(loadTickets(context, { allowMissing: true }), catalog);
  return change;
}

function planGeneratedFile(
  file: GeneratedFile, directory: string, context: TemplateContext, replace: readonly string[],
): FileChange | undefined {
  const path = join(directory, file.path);
  const contents = renderGeneratedFile(file, context);
  const existing = lstatSync(path, { throwIfNoEntry: false });
  if (!existing) return { path, contents, creationMode: file.executable ? 0o777 : 0o666 };
  if (!existing.isFile()) throw new Error(`Expected a regular file at ${path}.`);

  const mode = existing.mode & 0o777;
  const meetsMode = !file.executable || (mode & 0o100) !== 0;
  const current = readFileSync(path);
  if (meetsMode && current.equals(Buffer.from(contents))) return undefined;

  const approved = replace.includes(file.path);
  if (!approved && meetsMode && file.isCompatible?.(file, context, current)) {
    return undefined;
  }
  if (!approved) throw new Error(`Conflict at ${path}. Use --replace ${file.path} to approve replacement.`);

  return { path, contents, replacementMode: file.executable ? mode | 0o100 : mode };
}
