/** Delimiters for a document's leading HTML metadata comment. */
export const HTML_COMMENT_OPEN = '<!--';
export const HTML_COMMENT_CLOSE = '-->';

/** Filename suffix for workspace Markdown documents. */
export const MARKDOWN_EXTENSION = '.md';

/** Prefix for files staged beside a document before an atomic write. */
export const STAGING_FILE_PREFIX = '.local-tickets-';

/** Require a full ISO calendar date, clock time, and explicit timezone. */
export const TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

/** Capture the fractional digits of a validated timestamp, omitting trailing zeroes. */
export const TIMESTAMP_FRACTION_PATTERN = /\.(\d*?[1-9])0*(?=Z|[+-])/;
