import { randomUUID } from 'node:crypto';
import { closeSync, fchmodSync, fsyncSync, linkSync, openSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * Stage a complete document beside its destination. A replacement mode enables
 * atomic rename and preserves the original file permissions. Creation uses an
 * atomic link so an existing destination cannot be overwritten.
 * @throws If staging or committing the document fails.
 */
export function writeTicketFile(destination: string, document: string, replacementMode?: number): void {
  const temporaryPath = join(dirname(destination), `.local-tickets-${randomUUID()}.tmp`);
  try {
    const fd = openSync(temporaryPath, 'wx', replacementMode === undefined ? 0o666 : 0o600);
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
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`Could not write ticket at ${JSON.stringify(destination)}. ${detail}`, { cause });
  }
}
