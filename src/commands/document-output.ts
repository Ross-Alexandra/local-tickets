/** Format one JSON value as a single newline-terminated CLI response. */
export function formatJson(value: unknown): string {
  return `${JSON.stringify(value)}\n`;
}

/** Append the original Markdown to human-readable document output. */
export function appendMarkdownBody(summary: string, body: string): string {
  if (body === '') return summary;

  return summary + '\n' + body + (body.endsWith('\n') ? '' : '\n');
}
