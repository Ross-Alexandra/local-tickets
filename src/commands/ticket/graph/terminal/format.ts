import type { GraphOutput } from '../types.ts';
import type { TreeRow, TreeSymbols } from './types.ts';

/** Count distinct tickets, dependencies and represented projects. */
export function formatHeader({ nodes, edges }: GraphOutput): string {
  const projects = new Set(nodes.map(ticket => ticket.project));
  return [
    `${nodes.length} ticket${nodes.length === 1 ? '' : 's'}`,
    `${edges.length} dependenc${edges.length === 1 ? 'y' : 'ies'}`,
    `${projects.size} project${projects.size === 1 ? '' : 's'}`,
  ].join(' | ');
}

/** Render a single occurrence with its ancestor guides and ticket label. */
export function formatRow(row: TreeRow, symbols: TreeSymbols): string {
  return formatPrefix(row, symbols) + formatLabel(row, symbols);
}

/** Explain the same markers used in the tree. */
export function formatLegend(symbols: TreeSymbols): string {
  const states = Object.entries(symbols.states).map(([state, marker]) => `${marker} ${state}`);
  return [...states, `${symbols.reference} already shown`].join('  ');
}

function formatPrefix({ ancestors, branch }: TreeRow, symbols: TreeSymbols): string {
  if (!branch) return '';

  const indent = ancestors
    .map(parent => parent.hasFollowingSibling ? symbols.continuation : symbols.empty)
    .join('');

  return indent + (branch.hasFollowingSibling ? symbols.middle : symbols.last);
}

function formatLabel({ ticket, isReference }: TreeRow, symbols: TreeSymbols): string {
  const marker = isReference ? symbols.reference : symbols.states[ticket.readiness.state];
  return `${marker} ${singleLine(ticket.id)}  ${singleLine(ticket.title)}`;
}

function singleLine(value: string): string {
  // Keep embedded terminal controls and line breaks from changing the display.
  return value.replace(/[\p{Cc}\s]+/gu, ' ').trim();
}
