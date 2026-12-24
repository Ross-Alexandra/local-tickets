import { ProjectStatus, type ProjectTransition } from './types.ts';

/** Marker on the first line of a project metadata comment. */
export const PROJECT_METADATA_MARKER = 'local-tickets-project';

/** Values applied to omitted project metadata and identifier settings. */
export const PROJECT_DEFAULTS = {
  default: false,
  priorityAdjustment: 0,
  identifierStrategy: 'sequential',
  identifierPrefix: 'LT',
  sequentialPadding: 4,
  randomLength: 6,
} as const;

/** Allowed source and destination statuses for each project lifecycle operation. */
export const PROJECT_TRANSITIONS = {
  start: { from: ProjectStatus.planned, to: ProjectStatus.active },
  close: { from: ProjectStatus.active, to: ProjectStatus.closed },
  reopen: { from: ProjectStatus.closed, to: ProjectStatus.active },
} as const satisfies Record<ProjectTransition, { from: ProjectStatus; to: ProjectStatus }>;
