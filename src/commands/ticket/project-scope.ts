import { ProjectStatus, type ProjectCatalog } from '../../extensions/projects/index.ts';
import type { ProjectTicket } from '../../extensions/tickets/index.ts';
import { ArgumentResultKind, type ParsedArguments } from '../command.ts';

/** Build a view over all active projects or a single explicitly selected project. */
export function resolveProjectScope(
  catalog: ProjectCatalog,
  project: string | undefined,
): ParsedArguments<(ticket: ProjectTicket) => boolean> {
  if (project === undefined) {
    return { kind: ArgumentResultKind.parsed, values: ticket => ticket.projectStatus === ProjectStatus.active };
  }
  if (!catalog.byId.has(project)) {
    return { kind: ArgumentResultKind.error, text: `Unknown --project ${JSON.stringify(project)}.` };
  }

  return { kind: ArgumentResultKind.parsed, values: ticket => ticket.project === project };
}
