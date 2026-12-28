import { randomUUID } from 'node:crypto';
import { closeSync, fchmodSync, fsyncSync, linkSync, openSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { STAGING_FILE_PREFIX } from './config.ts';
import type { DocumentWriteOptions } from './types.ts';

/**
 * Stage a complete document beside its destination. A replacement mode enables
 * atomic rename and preserves the original file permissions. Creation uses an
 * atomic link so an existing destination cannot be overwritten.
 * @throws If staging or committing the document fails.
 */
export function writeDocumentFile(
  destination: string,
  document: string,
  { creationMode = 0o666, replacementMode }: DocumentWriteOptions = {},
): void {
  const temporaryPath = join(dirname(destination), `${STAGING_FILE_PREFIX}${randomUUID()}.tmp`);
  const fd = openSync(temporaryPath, 'wx', replacementMode === undefined ? creationMode : 0o600);
  try {
    try {
      writeFileSync(fd, document, 'utf8');
      if (replacementMode !== undefined) fchmodSync(fd, replacementMode);

      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }

    if (replacementMode === undefined) {
      linkSync(temporaryPath, destination);
    } else {
      renameSync(temporaryPath, destination);
    }
  } finally {
    rmSync(temporaryPath, { force: true });
  }
}
