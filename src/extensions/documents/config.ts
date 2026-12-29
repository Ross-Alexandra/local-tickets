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

/** Byte limit for a portable Markdown filename, including the extension. */
export const MAX_FILENAME_BYTES = 255;

/** Characters to reject in a portable Markdown filename. */
export const UNSAFE_FILENAME_CHARACTERS = /[<>:"/\\|?*\p{Cc}]/u;

/** Windows device names, including names followed by a file extension. */
export const WINDOWS_DEVICE_NAME = /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/iu;

/** Line breaks disallowed in a new document title. */
export const TITLE_LINE_BREAK = /[\r\n\u2028\u2029]/u;

/** Markdown syntax that needs escaping in a heading's literal title. */
export const TITLE_MARKDOWN_SYNTAX = /[\\`*_[\]<>&#~]/gu;

/** Match an ATX level-one heading after optional blank lines, excluding indented code. */
export const LEADING_TITLE_HEADING = /^((?:[ \t]*\r?\n)* {0,3})#(?:[ \t][^\r\n]*)?(?=\r?\n|$)/u;
