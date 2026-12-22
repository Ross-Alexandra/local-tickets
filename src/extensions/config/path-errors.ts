type PathValidationReason =
  | 'invalid-relative-path'
  | 'workspace-not-direct-child'
  | 'workspace-outside-root'
  | 'archive-outside-workspace'
  | 'archive-overlaps-active-directory';

const requirements = {
  'invalid-relative-path': 'be a non-empty relative path.',
  'workspace-not-direct-child': 'name a direct child of the project root without ".." segments.',
  'workspace-outside-root': 'resolve beneath the project root.',
  'archive-outside-workspace': 'resolve beneath the workspace.',
  'archive-overlaps-active-directory': 'not overlap tickets/ or projects/.',
} satisfies Record<PathValidationReason, string>;

/** A failed workspace or archive path rule, independent of the configuration field. */
export class PathValidationError extends Error {
  readonly reason: PathValidationReason;

  constructor(reason: PathValidationReason, options?: { field: string; cause: PathValidationError }) {
    super(`${options?.field ?? 'Path'} must ${requirements[reason]}`, options);
    this.name = 'PathValidationError';
    this.reason = reason;
  }

  /** Add the configuration field and retain this validation failure as the cause. */
  withField(field: string): PathValidationError {
    return new PathValidationError(this.reason, { field, cause: this });
  }
}
