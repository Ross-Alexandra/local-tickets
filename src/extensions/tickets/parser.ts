import { DocumentMetadataError, isTimestamp, parseDocumentMetadata } from '../document-metadata/index.ts';
import { TICKET_METADATA_MARKER } from './config.ts';
import type { Ticket } from './types.ts';

/**
 * Parse a Markdown ticket and retain its source path and original body.
 * @throws If the document lacks valid metadata.
 */
export function parseTicket(document: string, sourcePath: string): Ticket {
  try {
    const { metadata, body } = parseDocumentMetadata(document, TICKET_METADATA_MARKER);

    return { ...parseMetadata(metadata), sourcePath, body };
  } catch (cause) {
    if (!(cause instanceof DocumentMetadataError)) throw cause;

    throw new Error(`Invalid ticket at ${JSON.stringify(sourcePath)}. ${cause.message}`, { cause });
  }
}

function parseMetadata(value: Record<string, unknown>): Omit<Ticket, 'sourcePath' | 'body'> {
  const { id, title, project, status, priority, blockedBy, createdAt } = value;
  if (!isNonblankString(id)) throw new DocumentMetadataError('id must be a nonblank string.');
  if (!isNonblankString(title)) throw new DocumentMetadataError('title must be a nonblank string.');
  if (!isNonblankString(project)) throw new DocumentMetadataError('project must be a nonblank string.');
  if (status !== 'open' && status !== 'doing' && status !== 'done' && status !== 'cancelled') {
    throw new DocumentMetadataError('status must be open, doing, done, or cancelled.');
  }
  if (typeof priority !== 'number' || !Number.isInteger(priority) || priority < 0) {
    throw new DocumentMetadataError('priority must be a non-negative integer.');
  }
  if (!Array.isArray(blockedBy) || !blockedBy.every(isNonblankString)) {
    throw new DocumentMetadataError('blockedBy must be an array of nonblank ticket IDs.');
  }
  if (typeof createdAt !== 'string' || !isTimestamp(createdAt)) {
    throw new DocumentMetadataError('createdAt must be a valid ISO 8601 timestamp.');
  }

  return { id, title, project, status, priority, blockedBy, createdAt };
}

function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}
