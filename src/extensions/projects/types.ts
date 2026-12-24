/** Lifecycle states stored in project metadata. */
export const ProjectStatus = {
  planned: 'planned',
  active: 'active',
  closed: 'closed',
} as const;

/** A lifecycle state supported by project metadata. */
export type ProjectStatus = (typeof ProjectStatus)[keyof typeof ProjectStatus];

const projectStatuses: readonly string[] = Object.values(ProjectStatus);

/** Check whether a value names a supported project lifecycle status. */
export function isProjectStatus(value: unknown): value is ProjectStatus {
  return typeof value === 'string' && projectStatuses.includes(value);
}

/** Validated identifier generation settings with defaults applied. */
export type ProjectIdentifiers =
  | { readonly strategy: 'sequential'; readonly prefix: string; readonly padding: number }
  | { readonly strategy: 'numeric' | 'alphanumeric'; readonly prefix: string; readonly length: number };

/** Parsed project metadata and original Markdown body. */
export type Project = {
  readonly id: string;
  readonly title: string;
  readonly default: boolean;
  readonly priorityAdjustment: number;
  readonly identifiers: ProjectIdentifiers;
  readonly createdAt: string;
  readonly sourcePath: string;
  readonly body: string;
} & (
  | { readonly status: Exclude<ProjectStatus, typeof ProjectStatus.closed>; readonly closedAt?: string }
  | { readonly status: typeof ProjectStatus.closed; readonly closedAt: string }
);

/** A project loaded from the regular or archive directory. */
export type StoredProject = Project & { readonly archived: boolean };

/** Workspace projects indexed by ID, with the inferred creation default when one exists. */
export interface ProjectCatalog {
  readonly byId: ReadonlyMap<string, StoredProject>;
  readonly defaultProject: StoredProject | undefined;
}

/** Inputs for a new planned project. The title and ticket prefix may be derived from its ID. */
export interface NewProject {
  readonly id: string;
  readonly title?: string;
  readonly prefix?: string;
  readonly createdAt: string;
}

/** The committed project and validated catalog that includes it. */
export interface ProjectMutation {
  readonly project: StoredProject;
  readonly catalog: ProjectCatalog;
}

/** The explicit lifecycle operations that change a project's status. */
export type ProjectTransition = 'start' | 'close' | 'reopen';
