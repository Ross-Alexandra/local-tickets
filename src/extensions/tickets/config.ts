import { TicketStatus } from './types.ts';

/** Marker on the first line of a ticket's metadata comment. */
export const TICKET_METADATA_MARKER = 'local-tickets';

/** Allowed source statuses by lifecycle transition destination. */
export const TICKET_TRANSITION_SOURCES = {
  [TicketStatus.open]: [TicketStatus.done, TicketStatus.cancelled],
  [TicketStatus.doing]: [TicketStatus.open],
  [TicketStatus.done]: [TicketStatus.doing],
  [TicketStatus.cancelled]: [TicketStatus.open, TicketStatus.doing],
} as const;

/** Digits used by the numeric identifier strategy. */
export const NUMERIC_ALPHABET = '0123456789';

/** Crockford base32 characters, omitting I, L, O, and U. */
export const BASE32_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Maximum number of random candidates drawn per allocation. */
export const RANDOM_ID_ATTEMPTS = 128;

/** Byte limit for a portable ticket filename, including the extension. */
export const MAX_FILENAME_BYTES = 255;

/** Characters to reject in a portable ticket filename. */
export const UNSAFE_FILENAME_CHARACTERS = /[<>:"/\\|?*\p{Cc}]/u;

/** Windows device names, including names followed by a file extension. */
export const WINDOWS_DEVICE_NAME = /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/iu;
