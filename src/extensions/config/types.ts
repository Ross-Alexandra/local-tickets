/** A normalized retention policy. Archive directories are absolute paths. */
export type RetentionPolicy =
  | { strategy: 'preserve' | 'delete' }
  | { strategy: 'archive'; directory: string };

/** Resolved paths and retention policies used by workspace commands and stores. */
export interface ProjectContext {
  root: string;
  directory: string;
  ticketsDirectory: string;
  projectsDirectory: string;
  retention: {
    tickets: RetentionPolicy;
    projects: RetentionPolicy;
  };
}
