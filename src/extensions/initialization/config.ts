import { DEFAULT_WORKSPACE_DIRECTORY } from '../config/index.ts';
import { markdownFilename } from '../documents/index.ts';
import { CONFIGURATION_FILENAME } from '../project-root/index.ts';
import { launcherParent, matchesEmbeddedLauncher, renderLauncherTarget } from './launcher.ts';
import { FilePolicy, type ManifestFile } from './types.ts';

/** Project to seed when no project documents exist. */
export const DEFAULT_PROJECT = 'main';

/**
 * Directories reference resolved ProjectContext paths in creation order.
 * Configuration lives at the root. Generated files pair a workspace-relative
 * destination with a template name and its placeholder values.
 */
export const WORKSPACE_MANIFEST = {
  defaultDirectory: DEFAULT_WORKSPACE_DIRECTORY,
  directories: ['directory', 'projectsDirectory', 'ticketsDirectory'],
  files: {
    configuration: { path: CONFIGURATION_FILENAME, policy: FilePolicy.createOrValidate },
    initialProject: { directory: 'projectsDirectory', filename: markdownFilename, policy: FilePolicy.seedProject },
    ticketPlaceholder: { directory: 'ticketsDirectory', path: '.gitkeep', contents: '', policy: FilePolicy.createIfMissing },
    launcher: {
      path: 'lt',
      policy: FilePolicy.replaceWithApproval,
      template: 'lt.sh',
      values: ({ workspace, embedded }) => ({
        parent: launcherParent(workspace),
        target: renderLauncherTarget(embedded),
      }),
      executable: true,
      isCompatible: matchesEmbeddedLauncher,
    },
    agents: {
      path: 'AGENTS.md',
      policy: FilePolicy.replaceWithApproval,
      template: 'AGENTS.md',
      values: ({ launcher }) => ({ launcher }),
    },
    readme: {
      path: 'README.md',
      policy: FilePolicy.replaceWithApproval,
      template: 'README.md',
      values: ({ launcher }) => ({ launcher }),
    },
  } as const satisfies Record<string, ManifestFile>,
} as const;

/** Workspace-relative filenames accepted by --replace. */
export const REPLACEABLE_FILES: readonly string[] = Object.values(WORKSPACE_MANIFEST.files)
  .filter(file => file.policy === FilePolicy.replaceWithApproval)
  .map(file => file.path);
