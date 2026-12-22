/** A directed edge from one node ID to another. */
export interface Edge {
  readonly from: string;
  readonly to: string;
}

/** Incoming and outgoing neighbors indexed by node ID, in lexicographic order. */
export interface DirectedGraph {
  readonly incoming: ReadonlyMap<string, readonly string[]>;
  readonly outgoing: ReadonlyMap<string, readonly string[]>;
}

/** Structural validation failures expressed in node IDs. */
export type GraphIssue =
  | { readonly kind: 'duplicate-node'; readonly id: string }
  | { readonly kind: 'unknown-endpoint'; readonly id: string; readonly edge: Edge }
  | { readonly kind: 'duplicate-edge' | 'self-edge'; readonly edge: Edge }
  | { readonly kind: 'cycle'; readonly path: readonly string[] };
