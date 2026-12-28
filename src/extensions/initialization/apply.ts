import { mkdirSync } from 'node:fs';
import { writeDocumentFile } from '../documents/index.ts';
import type { InitializationPlan } from './types.ts';

/** Create missing directories and publish each file atomically, stopping on the first failure. */
export function applyInitialization(plan: InitializationPlan): void {
  for (const directory of plan.directories) mkdirSync(directory);
  for (const file of plan.files) writeDocumentFile(file.path, file.contents, file);
}
