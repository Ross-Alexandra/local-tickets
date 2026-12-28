import type { ProjectStatus } from '../projects/index.ts';

/** Workflow states stored in ticket metadata. */
export const TicketStatus = {
  open: 'open',
  doing: 'doing',
  done: 'done',
  cancelled: 'cancelled',
} as const;

/** A workflow state supported by ticket metadata. */
export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus];

const ticketStatuses: readonly string[] = Object.values(TicketStatus);

/** Check whether a value names a supported ticket workflow status. */
export function isTicketStatus(value: unknown): value is TicketStatus {
  return typeof value === 'string' && ticketStatuses.includes(value);
}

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
  /** Present for tickets stored in the configured archive. */
  readonly archived?: true;

  /** The original document text following the metadata comment. */
  readonly body: string;
}

/** Ticket document contents without filesystem information. */
export type TicketContent = Omit<Ticket, 'sourcePath' | 'archived'>;

/** Contents of a new ticket, with optional explicit ID and project selection. */
export type NewTicket = Omit<TicketContent, 'id' | 'project'> & {
  readonly id?: string;
  readonly project?: string;
};

/** Fields to update on an existing ticket. Omitted fields retain their stored values. */
export type TicketChanges = Partial<Omit<TicketContent, 'id'>>;

/** The committed ticket and full graph that includes it. */
export interface TicketMutation {
  readonly ticket: Ticket;
  readonly graph: TicketGraph;
}

/** A ticket with its validated project status and the priority values used for selection and output. */
export interface ProjectTicket extends Ticket {
  readonly projectStatus: ProjectStatus;
  readonly priorityAdjustment: number;
  readonly effectivePriority: number;
}

/** Workflow status as analyzed against the workspace's dependencies. */
export type TicketReadiness =
  | { readonly state: 'ready' | Exclude<TicketStatus, typeof TicketStatus.open> }
  | { readonly state: 'blocked'; readonly unsatisfiedDependencies: readonly string[] };

/** Validated tickets, both dependency directions, and the readiness of each ticket. */
export interface TicketGraph {
  readonly byId: ReadonlyMap<string, ProjectTicket>;
  readonly blockedBy: ReadonlyMap<string, readonly string[]>;
  readonly blocks: ReadonlyMap<string, readonly string[]>;
  readonly readiness: ReadonlyMap<string, TicketReadiness>;
}
