/** Raw UTF-8 document text and the path it was read from. */
export interface DocumentSource {
  readonly sourcePath: string;
  readonly text: string;
}

/** Decoded metadata and the exact Markdown text following the leading comment. */
export interface ParsedDocument {
  readonly metadata: Record<string, unknown>;
  readonly body: string;
}

/** Options for publishing a document. Omit the mode to create a new file without overwriting. */
export interface DocumentWriteOptions {
  /** Initial permissions for a new file, subject to umask. */
  readonly creationMode?: number;
  /** Permission bits to apply when atomically replacing a file. */
  readonly replacementMode?: number;
}
