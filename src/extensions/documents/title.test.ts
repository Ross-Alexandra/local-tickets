import { expect, test } from '@jest/globals';
import { replaceDocumentTitleHeading } from './title.ts';

test.each([
  ['# Old\r\nNotes', '\r\n\r\n# New\r\nNotes'],
  ['', '\n\n# New\n'],
  ['\n# Old', '\n# New'],
  ['\n\n#\n', '\n\n# New\n'],
  ['\r\n \r\n  # Old ###\r\n# Keep', '\r\n \r\n  # New\r\n# Keep'],
  ['\r\n## Details', '\r\n\r\n# New\r\n\r\n## Details'],
  ['\n\nText\n# Keep', '\n\n# New\n\nText\n# Keep'],
  ['\n    # Code', '\n\n# New\n\n    # Code'],
  ['~~~\n# Code\n~~~', '\n\n# New\n\n~~~\n# Code\n~~~'],
])('updates only the leading title in %j', (body, expected) => {
  expect(replaceDocumentTitleHeading(body, 'New')).toBe(expected);
});
