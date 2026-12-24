import { TITLE_LINE_BREAK, TITLE_MARKDOWN_SYNTAX } from './config.ts';

/** Normalize a new document title, or return undefined for a blank or multiline title. */
export function normalizeDocumentTitle(value: string | undefined): string | undefined {
  if (value === undefined || TITLE_LINE_BREAK.test(value)) return undefined;

  return value.trim() || undefined;
}

/** Render a first-level Markdown heading that displays the supplied title literally. */
export function documentTitleHeading(title: string): string {
  return '# ' + title.replace(TITLE_MARKDOWN_SYNTAX, character => '\\' + character);
}
