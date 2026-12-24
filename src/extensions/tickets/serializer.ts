import { serializeDocumentMetadata } from '../document-metadata/index.ts';
import { TICKET_METADATA_MARKER } from './config.ts';
import type { TicketContent } from './types.ts';

/** Serialize ticket fields in canonical order followed by any original extra metadata and the exact body. */
export function serializeTicket(ticket: TicketContent, originalMetadata: Record<string, unknown> = {}): string {
  const { id, title, project, status, priority, blockedBy, createdAt, body } = ticket;
  const fields = { id, title, project, status, priority, blockedBy, createdAt };
  const extraFields = Object.keys(originalMetadata).sort()
    .filter(key => !Object.hasOwn(fields, key))
    .map(key => [key, originalMetadata[key]] as const);

  return serializeDocumentMetadata(TICKET_METADATA_MARKER, { ...fields, ...Object.fromEntries(extraFields) }, body);
}
