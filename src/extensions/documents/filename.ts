import {
  MARKDOWN_EXTENSION, MAX_FILENAME_BYTES, UNSAFE_FILENAME_CHARACTERS, WINDOWS_DEVICE_NAME,
} from './config.ts';

/**
 * Form a portable Markdown filename for a new resource.
 * Returns undefined if the ID cannot be used as a single filename on supported platforms.
 */
export function markdownFilename(id: string): string | undefined {
  if (!isPortableComponent(id)) return undefined;

  const filename = id + MARKDOWN_EXTENSION;
  return Buffer.byteLength(filename) <= MAX_FILENAME_BYTES ? filename : undefined;
}

/** Check whether a name is a single portable directory component. */
export function isPortableDirectoryName(name: string): boolean {
  return isPortableComponent(name) && !name.endsWith('.');
}

function isPortableComponent(name: string): boolean {
  return name !== '' && name === name.trim() && name !== '.' && name !== '..'
    && !UNSAFE_FILENAME_CHARACTERS.test(name) && !WINDOWS_DEVICE_NAME.test(name)
    && Buffer.byteLength(name) <= MAX_FILENAME_BYTES;
}
