import { HTML_COMMENT_CLOSE, HTML_COMMENT_OPEN } from './config.ts';

/** Serialize a leading metadata comment and append the body verbatim. */
export function serializeDocumentMetadata(marker: string, metadata: Record<string, unknown>, body: string): string {
  // Escape the closing delimiter within JSON strings while retaining their decoded values.
  const json = JSON.stringify(metadata, null, 2).replaceAll(HTML_COMMENT_CLOSE, '--\\u003e');
  return `${HTML_COMMENT_OPEN} ${marker}\n${json}\n${HTML_COMMENT_CLOSE}${body}`;
}
