import {
  DocumentMetadataError, isNonblankString, parseDocumentMetadata, requireNonblankString, requireTimestamp,
} from '../documents/index.ts';
import { TICKET_METADATA_MARKER } from './config.ts';
import { isTicketStatus, TicketStatus, type Ticket } from './types.ts';

/** Allowed status values formatted for English diagnostics and help. */
export const ticketStatusChoices = new Intl.ListFormat('en', { type: 'disjunction' }).format(Object.values(TicketStatus));

/**
 * Parse a Markdown ticket and retain its source path and original body.
 * @throws If the document lacks valid metadata.
 */
export function parseTicket(document: string, sourcePath: string): Ticket {
  return parseTicketWithMetadata(document, sourcePath).value;
}

/**
 * Parse a ticket and retain the raw metadata for rewrites that preserve extra fields.
 * @throws If the document lacks valid metadata.
 */
export function parseTicketWithMetadata(document: string, sourcePath: string) {
  try {
    const { metadata, body } = parseDocumentMetadata(document, TICKET_METADATA_MARKER);
    return { value: parseTicketFields(metadata, sourcePath, body), metadata };
  } catch (cause) {
    if (!(cause instanceof DocumentMetadataError)) throw cause;

    throw cause.withResource('ticket', sourcePath);
  }
}

function parseTicketFields(metadata: Record<string, unknown>, sourcePath: string, body: string): Ticket {
  const { status, priority, blockedBy } = metadata;
  const id = requireNonblankString(metadata, 'id');
  const title = requireNonblankString(metadata, 'title');
  const project = requireNonblankString(metadata, 'project');
  if (!isTicketStatus(status)) {
    throw new DocumentMetadataError(`status must be ${ticketStatusChoices}.`);
  }
  if (typeof priority !== 'number' || !Number.isInteger(priority) || priority < 0) {
    throw new DocumentMetadataError('priority must be a non-negative integer.');
  }
  if (!Array.isArray(blockedBy) || !blockedBy.every(isNonblankString)) {
    throw new DocumentMetadataError('blockedBy must be an array of nonblank ticket IDs.');
  }
  const createdAt = requireTimestamp(metadata, 'createdAt');

  return { id, title, project, status, priority, blockedBy, createdAt, sourcePath, body };
}
