import { DocumentMetadataError, isTimestamp, parseDocumentMetadata } from '../documents/index.ts';
import { TICKET_METADATA_MARKER } from './config.ts';
import { isTicketStatus, TicketStatus, type Ticket } from './types.ts';

/** Allowed status values formatted for English diagnostics and help. */
export const ticketStatusChoices = new Intl.ListFormat('en', { type: 'disjunction' }).format(Object.values(TicketStatus));

/**
 * Parse a Markdown ticket and retain its source path and original body.
 * @throws If the document lacks valid metadata.
 */
export function parseTicket(document: string, sourcePath: string): Ticket {
  return parseTicketWithMetadata(document, sourcePath).ticket;
}

/**
 * Parse a ticket and retain the raw metadata for rewrites that preserve extra fields.
 * @throws If the document lacks valid metadata.
 */
export function parseTicketWithMetadata(document: string, sourcePath: string): {
  ticket: Ticket;
  metadata: Record<string, unknown>;
} {
  try {
    const { metadata, body } = parseDocumentMetadata(document, TICKET_METADATA_MARKER);
    const ticket = { ...parseMetadata(metadata), sourcePath, body };

    return { ticket, metadata };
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
  if (!isTicketStatus(status)) {
    throw new DocumentMetadataError(`status must be ${ticketStatusChoices}.`);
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
