import { HTML_COMMENT_CLOSE, HTML_COMMENT_OPEN } from './config.ts';
import type { ParsedDocument } from './types.ts';

/** A missing or invalid metadata comment. Callers can add document and path context. */
export class DocumentMetadataError extends Error {}

/**
 * Read a leading metadata comment with the given marker and retain the text after it verbatim.
 * @throws {DocumentMetadataError} If the comment is missing or does not contain a JSON object.
 */
export function parseDocumentMetadata(document: string, marker: string): ParsedDocument {
  const firstNewline = document.indexOf('\n');
  const firstLine = document.slice(0, firstNewline).replace(/^\uFEFF/u, '').replace(/[ \t]*\r?$/u, '');
  if (firstNewline === -1 || firstLine !== `${HTML_COMMENT_OPEN} ${marker}`) {
    throw new DocumentMetadataError(`Expected a leading ${marker} metadata comment.`);
  }

  const metadataStart = firstNewline + 1;
  const metadataEnd = document.indexOf(HTML_COMMENT_CLOSE, metadataStart);
  if (metadataEnd === -1) {
    throw new DocumentMetadataError(`Unterminated ${marker} metadata comment.`);
  }

  let metadata: unknown;
  try {
    metadata = JSON.parse(document.slice(metadataStart, metadataEnd));
  } catch (cause) {
    if (!(cause instanceof SyntaxError)) throw cause;

    throw new DocumentMetadataError(`Invalid metadata JSON. ${cause.message}`, { cause });
  }

  if (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata)) {
    throw new DocumentMetadataError('Metadata must be a JSON object.');
  }

  return { metadata: metadata as Record<string, unknown>, body: document.slice(metadataEnd + HTML_COMMENT_CLOSE.length) };
}
