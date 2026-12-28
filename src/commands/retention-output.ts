import { RetentionStrategy } from '../extensions/config/index.ts';
import type { PendingRetention } from '../extensions/workspace/index.ts';
import type { CommandIO } from './command.ts';

/** Report blocked retention to stderr and completed retention in human output. */
export function reportRetention(io: CommandIO, retention: PendingRetention | undefined, json: boolean): void {
  if (!retention) return;

  if (retention.blockedBy) io.stderr(formatRetention(retention));
  else if (!json) io.stdout(formatRetention(retention));
}

/** Describe a retention action or explain why it remains pending. */
export function formatRetention(action: PendingRetention, dryRun = false): string {
  const { entity, id, strategy, blockedBy } = action;
  const resource = `${entity} ${JSON.stringify(id)}`;
  if (blockedBy) {
    const reason = entity === 'ticket' ? 'referenced by tickets' : 'still owns tickets';
    return `Pending retention for ${resource}: cannot ${strategy}; ${reason} ${blockedBy.map(value => JSON.stringify(value)).join(', ')}.\n`;
  }
  if (dryRun) return `Would ${strategy} ${resource}.\n`;

  return `${strategy === RetentionStrategy.archive ? 'Archived' : 'Deleted'} ${resource}.\n`;
}
