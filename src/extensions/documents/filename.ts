import {
  MARKDOWN_EXTENSION, MAX_FILENAME_BYTES, UNSAFE_FILENAME_CHARACTERS, WINDOWS_DEVICE_NAME,
} from './config.ts';

/**
 * Form a portable Markdown filename for a new resource.
 * Returns undefined if the ID cannot be used as a single filename on supported platforms.
 */
export function markdownFilename(id: string): string | undefined {
  const filename = id + MARKDOWN_EXTENSION;
  if (id === '' || id !== id.trim() || id === '.' || id === '..'
    || UNSAFE_FILENAME_CHARACTERS.test(id) || WINDOWS_DEVICE_NAME.test(filename)
    || Buffer.byteLength(filename) > MAX_FILENAME_BYTES) {
    return undefined;
  }

  return filename;
}
