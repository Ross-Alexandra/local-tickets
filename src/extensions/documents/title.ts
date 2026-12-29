import { LEADING_TITLE_HEADING, TITLE_LINE_BREAK, TITLE_MARKDOWN_SYNTAX } from './config.ts';

/** Normalize a document title, or return undefined for a blank or multiline title. */
export function normalizeDocumentTitle(value: string | undefined): string | undefined {
  if (value === undefined || TITLE_LINE_BREAK.test(value)) return undefined;

  return value.trim() || undefined;
}

/** Render a first-level Markdown heading that displays the supplied title literally. */
export function documentTitleHeading(title: string): string {
  return '# ' + title.replace(TITLE_MARKDOWN_SYNTAX, character => '\\' + character);
}

/** Replace a leading title heading or insert one before the original Markdown body. */
export function replaceDocumentTitleHeading(body: string, title: string): string {
  const heading = documentTitleHeading(title);
  const newline = body.match(/\r?\n/u)?.[0] ?? '\n';
  const match = LEADING_TITLE_HEADING.exec(body);
  if (match) {
    // The body starts immediately after the metadata comment, sometimes on the same line.
    const leading = match[1] ?? '';
    const separator = leading.includes('\n') ? '' : newline + newline;
    return separator + leading + heading + body.slice(match[0].length);
  }

  const prefix = newline + newline + heading;
  if (body === '') return prefix + newline;
  if (body.startsWith(newline + newline)) return prefix + body;
  if (body.startsWith(newline)) return prefix + newline + body;

  return prefix + newline + newline + body;
}
