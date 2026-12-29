import type { TreeSymbols } from './types.ts';

/** Default terminal connectors and state markers. */
export const unicodeSymbols: TreeSymbols = {
  continuation: '│   ',
  empty: '    ',
  middle: '├── ',
  last: '└── ',
  reference: '↪',
  states: { ready: '◆', blocked: '○', doing: '●', done: '✓', cancelled: '×' },
};

/** Plain connectors and markers for terminals without box drawing. */
export const asciiSymbols: TreeSymbols = {
  continuation: '|   ',
  empty: '    ',
  middle: '|-- ',
  last: '\\-- ',
  reference: '->',
  states: { ready: '[R]', blocked: '[B]', doing: '[W]', done: '[D]', cancelled: '[X]' },
};
