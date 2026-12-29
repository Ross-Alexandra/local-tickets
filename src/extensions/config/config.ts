import { RetentionStrategy } from './types.ts';

/** The schema version accepted by the project configuration loader. */
export const SCHEMA_VERSION = 1;

/** The workspace directory used when .local-tickets is absent. */
export const DEFAULT_WORKSPACE_DIRECTORY = 'work';

/** Whether to place new tickets in a directory named for the owning project. */
export const DEFAULT_GROUP_TICKETS_BY_PROJECT = true;

/** Strategies applied independently when the corresponding retention policy is omitted. */
export const DEFAULT_RETENTION_STRATEGIES = {
  tickets: RetentionStrategy.archive,
  projects: RetentionStrategy.preserve,
} as const;

/** The workspace subdirectory containing the default ticket and project archives. */
export const DEFAULT_ARCHIVE_DIRECTORY = 'archive';
