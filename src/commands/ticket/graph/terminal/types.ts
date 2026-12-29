import type { GraphNode } from '../types.ts';

/** A branch continues vertically when another sibling follows. */
export interface Branch {
  readonly hasFollowingSibling: boolean;
}

/** Position of one ticket occurrence in the dependency forest. Roots have no branch. */
export interface TreeRow {
  readonly ticket: GraphNode;
  readonly ancestors: readonly Branch[];
  readonly branch: Branch | undefined;
  readonly isReference: boolean;
}

/** Characters used to draw the tree and identify ticket states. */
export interface TreeSymbols {
  continuation: string;
  empty: string;
  middle: string;
  last: string;
  reference: string;
  states: Record<GraphNode['readiness']['state'], string>;
}
