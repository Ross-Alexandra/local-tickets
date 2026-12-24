import { PROJECT_TRANSITIONS } from './config.ts';
import { serializeProject } from './serializer.ts';
import type { ProjectTransition, StoredProject } from './types.ts';

/**
 * Serialize a project lifecycle change while preserving unrelated metadata and the exact body.
 * @throws If the project's current status or archive location prevents the operation.
 */
export function serializeProjectTransition(
  project: StoredProject,
  original: Record<string, unknown>,
  transition: ProjectTransition,
  now: string,
): string {
  const { from, to } = PROJECT_TRANSITIONS[transition];
  const { id, status, archived, body } = project;
  if (from !== status) {
    throw new Error(`Cannot ${transition} project ${JSON.stringify(id)} from ${status}. Expected ${from}.`);
  }
  if (archived) {
    throw new Error(`Cannot reopen archived project ${JSON.stringify(id)}. Move it to the regular project directory first.`);
  }

  const metadata: Record<string, unknown> = { ...original, status: to };
  if (transition === 'close') metadata.closedAt = now;
  if (transition === 'reopen') delete metadata.closedAt;

  return serializeProject(metadata, body);
}
