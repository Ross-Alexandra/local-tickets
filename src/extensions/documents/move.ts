import { linkSync, lstatSync, unlinkSync, type BigIntStats } from 'node:fs';
import { resolveDocumentDestination } from './mutations.ts';

/**
 * Move a regular document without replacing an existing destination.
 * @throws If linking fails or the source cannot be removed. Roll back only the link we created.
 */
export function moveDocument(workspace: string, sourcePath: string, destination: string): void {
  const source = resolveDocumentDestination(workspace, sourcePath);
  const target = resolveDocumentDestination(workspace, destination);
  const original = lstatSync(source, { bigint: true });
  if (!original.isFile()) throw new Error(`Expected a regular file at ${JSON.stringify(source)}.`);

  linkSync(source, target);
  try {
    requireSameFile(original, target);
    requireSameFile(original, source);
    unlinkSync(source);
  } catch (cause) {
    try {
      requireSameFile(original, source);
      requireSameFile(original, target);
      unlinkSync(target);
    } catch (rollbackError) {
      const failure = cause instanceof Error ? cause.message : String(cause);
      const reason = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
      throw new Error(
        `${failure} Could not roll back the move. Inspect ${JSON.stringify(source)} and ${JSON.stringify(target)}.`
        + ` Resolve any duplicate before retrying. ${reason}`, { cause: rollbackError },
      );
    }

    throw cause;
  }
}

function requireSameFile(original: BigIntStats, path: string): void {
  const current = lstatSync(path, { bigint: true });
  if (!current.isFile() || original.dev !== current.dev || original.ino !== current.ino) {
    throw new Error(`File changed during move at ${JSON.stringify(path)}.`);
  }
}
