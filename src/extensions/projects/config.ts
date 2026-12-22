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
