import type { StoredProject } from '../../extensions/projects/index.ts';

/** Build the public summary for a project in the validated catalog. */
export function projectSummary(project: StoredProject, isDefault: boolean) {
  const { id, title, status, priorityAdjustment, identifiers, createdAt, closedAt, archived } = project;
  return {
    id,
    title,
    status,
    default: isDefault,
    priorityAdjustment,
    identifiers,
    createdAt,
    ...(closedAt === undefined ? {} : { closedAt }),
    archived,
  };
}

/** Format a single-line description of a project and its lifecycle state. */
export function formatProjectSummary(project: ReturnType<typeof projectSummary>): string {
  const { id, title, status, default: isDefault, archived } = project;
  const details = [status, ...(isDefault ? ['default'] : []), ...(archived ? ['archived'] : [])];
  return `${id}  ${title.replace(/\s+/gu, ' ').trim()}  (${details.join(', ')})\n`;
}
