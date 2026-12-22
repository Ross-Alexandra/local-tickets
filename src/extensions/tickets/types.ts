import type { ProjectStatus } from '../projects/index.ts';

/** Workflow states stored in ticket metadata. */
export type TicketStatus = 'open' | 'doing' | 'done' | 'cancelled';

/** Parsed ticket metadata and its source Markdown. */
export interface Ticket {
  readonly id: string;
  readonly project: string;
  readonly status: TicketStatus;
  /** The base priority stored in ticket metadata. */
  readonly priority: number;
  readonly blockedBy: readonly string[];
  readonly createdAt: string;
  readonly title: string;
  readonly sourcePath: string;
  /** The original document text following the metadata comment. */
  readonly body: string;
}

/** A ticket with its validated project status and the priority values used for selection and output. */
export interface ProjectTicket extends Ticket {
  readonly projectStatus: ProjectStatus;
  readonly priorityAdjustment: number;
  readonly effectivePriority: number;
}
