/** Strategies used to retain terminal tickets and closed projects. */
export const RetentionStrategy = {
  preserve: 'preserve',
  archive: 'archive',
  delete: 'delete',
} as const;

/** A supported retention strategy. */
export type RetentionStrategy = (typeof RetentionStrategy)[keyof typeof RetentionStrategy];

const retentionStrategies: readonly string[] = Object.values(RetentionStrategy);

/** Check whether a value names a supported retention strategy. */
export function isRetentionStrategy(value: unknown): value is RetentionStrategy {
  return typeof value === 'string' && retentionStrategies.includes(value);
}

/** A normalized retention policy. Archive directories are absolute paths. */
export type RetentionPolicy =
  | { strategy: typeof RetentionStrategy.preserve | typeof RetentionStrategy.delete }
  | { strategy: typeof RetentionStrategy.archive; directory: string };

/** Resolved paths and retention policies used by workspace commands and stores. */
export interface ProjectContext {
  root: string;
  directory: string;
  ticketsDirectory: string;
  groupTicketsByProject: boolean;
  projectsDirectory: string;
  retention: {
    tickets: RetentionPolicy;
    projects: RetentionPolicy;
  };
}
