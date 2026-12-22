/** Literal opening delimiter for an HTML comment in a ticket document. */
export const HTML_COMMENT_OPEN = '<!--';

/** Literal closing delimiter for an HTML comment in a ticket document. */
export const HTML_COMMENT_CLOSE = '-->';

/** Literal first line of a ticket's metadata comment, excluding the newline. */
export const TICKET_METADATA_OPEN = `${HTML_COMMENT_OPEN} local-tickets`;

/** Match the metadata opener on the first line, allowing a UTF-8 BOM and CRLF. */
export const METADATA_OPEN_PATTERN = new RegExp(String.raw`^\uFEFF?${TICKET_METADATA_OPEN}[ \t]*\r?\n`);

/** Match the closing delimiter of an HTML comment. */
export const METADATA_CLOSE_PATTERN = new RegExp(HTML_COMMENT_CLOSE);

/** Require a full ISO calendar date, clock time, and explicit timezone. */
export const TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
