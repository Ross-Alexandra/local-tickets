import { METADATA_CLOSE_PATTERN, METADATA_OPEN_PATTERN, TIMESTAMP_PATTERN } from './config.ts';
import type { Ticket } from './types.ts';

/**
 * Parse a Markdown ticket and retain its source path and original body.
 * @throws If the document lacks valid metadata.
 */
export function parseTicket(document: string, sourcePath: string): Ticket {
  try {
    const header = METADATA_OPEN_PATTERN.exec(document);
    if (!header) throw new TicketFormatError('Expected a leading local-tickets metadata comment.');

    const afterHeader = document.slice(header[0].length);
    const metadataEnd = METADATA_CLOSE_PATTERN.exec(afterHeader);
    if (!metadataEnd) throw new TicketFormatError('Unterminated local-tickets metadata comment.');

    const metadata = parseMetadata(afterHeader.slice(0, metadataEnd.index));
    const body = afterHeader.slice(metadataEnd.index + metadataEnd[0].length);

    return { ...metadata, sourcePath, body };
  } catch (cause) {
    if (!(cause instanceof TicketFormatError)) throw cause;

    throw new Error(`Invalid ticket at ${JSON.stringify(sourcePath)}. ${cause.message}`, { cause });
  }
}

class TicketFormatError extends Error {}

function parseMetadata(json: string): Omit<Ticket, 'sourcePath' | 'body'> {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (cause) {
    if (!(cause instanceof SyntaxError)) throw cause;

    throw new TicketFormatError(`Invalid metadata JSON. ${cause.message}`, { cause });
  }

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TicketFormatError('Metadata must be a JSON object.');
  }

  const { id, title, project, status, priority, blockedBy, createdAt } = value as Record<string, unknown>;
  if (!isNonblankString(id)) throw new TicketFormatError('id must be a nonblank string.');
  if (!isNonblankString(title)) throw new TicketFormatError('title must be a nonblank string.');
  if (!isNonblankString(project)) throw new TicketFormatError('project must be a nonblank string.');
  if (status !== 'open' && status !== 'doing' && status !== 'done' && status !== 'cancelled') {
    throw new TicketFormatError('status must be open, doing, done, or cancelled.');
  }
  if (typeof priority !== 'number' || !Number.isInteger(priority) || priority < 0) {
    throw new TicketFormatError('priority must be a non-negative integer.');
  }
  if (!Array.isArray(blockedBy) || !blockedBy.every(isNonblankString)) {
    throw new TicketFormatError('blockedBy must be an array of nonblank ticket IDs.');
  }
  if (typeof createdAt !== 'string' || !isTimestamp(createdAt)) {
    throw new TicketFormatError('createdAt must be a valid ISO 8601 timestamp.');
  }

  return { id, title, project, status, priority, blockedBy, createdAt };
}

function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isTimestamp(value: string): boolean {
  const timestamp = TIMESTAMP_PATTERN.exec(value);
  if (!timestamp || timestamp[0] !== value) return false;

  // Compare the calendar date in UTC because Date can roll invalid days into the next month.
  const calendarDate = value.slice(0, 10);
  const parsedDate = new Date(calendarDate);
  if (Number.isNaN(parsedDate.getTime())) return false;

  return parsedDate.toISOString().slice(0, 10) === calendarDate;
}
