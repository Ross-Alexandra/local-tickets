/** Lifecycle states stored in project metadata. */
export type ProjectStatus = 'planned' | 'active' | 'closed';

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
  | { readonly status: 'planned' | 'active'; readonly closedAt?: string }
  | { readonly status: 'closed'; readonly closedAt: string }
);

/** A project loaded from the regular or archive directory. */
export type StoredProject = Project & { readonly archived: boolean };

/** Workspace projects indexed by ID, with the inferred creation default when one exists. */
export interface ProjectCatalog {
  readonly byId: ReadonlyMap<string, StoredProject>;
  readonly defaultProject: StoredProject | undefined;
}
