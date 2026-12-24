import { HTML_COMMENT_CLOSE, HTML_COMMENT_OPEN } from './config.ts';
import { isTimestamp } from './timestamp.ts';
import type { ParsedDocument } from './types.ts';

/** A missing or invalid metadata comment. Callers can add document and path context. */
export class DocumentMetadataError extends Error {
  /** Add the caller's resource name and source path to the parse diagnostic. */
  withResource(resource: string, sourcePath: string): Error {
    return new Error(`Invalid ${resource} at ${JSON.stringify(sourcePath)}. ${this.message}`, { cause: this });
  }
}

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

/** Check whether a metadata string has content outside its whitespace. */
export function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Read a required nonblank metadata string.
 * @throws {DocumentMetadataError} If the value is blank or missing.
 */
export function requireNonblankString(metadata: ParsedDocument['metadata'], field: string): string {
  const value = metadata[field];
  if (!isNonblankString(value)) throw new DocumentMetadataError(`${field} must be a nonblank string.`);

  return value;
}

/**
 * Read a required full ISO timestamp, retaining its supplied precision and offset.
 * @throws {DocumentMetadataError} If the timestamp is missing or invalid.
 */
export function requireTimestamp(metadata: ParsedDocument['metadata'], field: string): string {
  const value = metadata[field];
  if (typeof value !== 'string' || !isTimestamp(value)) {
    throw new DocumentMetadataError(`${field} must be a valid ISO 8601 timestamp.`);
  }

  return value;
}
