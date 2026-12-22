/** Workflow states stored in ticket metadata. */
export type TicketStatus = 'open' | 'doing' | 'done' | 'cancelled';

/** Parsed ticket metadata and its source Markdown. */
export interface Ticket {
  readonly id: string;
  readonly project: string;
  readonly status: TicketStatus;
  readonly priority: number;
  readonly blockedBy: readonly string[];
  readonly createdAt: string;
  readonly title: string;
  readonly sourcePath: string;
  /** The original document text following the metadata comment. */
  readonly body: string;
}
