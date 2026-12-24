import { randomInt } from 'node:crypto';
import { MAX_FILENAME_BYTES } from '../documents/index.ts';
import type { StoredProject } from '../projects/index.ts';
import { BASE32_ALPHABET, NUMERIC_ALPHABET, RANDOM_ID_ATTEMPTS } from './config.ts';
import type { TicketGraph } from './types.ts';

/** Allocate an explicit or generated ID against a validated workspace graph. */
export function allocateTicketId(graph: TicketGraph, project: StoredProject, explicitId?: string): string {
  if (explicitId !== undefined) {
    if (graph.byId.has(explicitId)) throw new Error(`Duplicate ticket ID ${JSON.stringify(explicitId)}.`);

    return explicitId;
  }

  const settings = project.identifiers;
  const prefix = `${settings.prefix}-`;
  const suffixLength = settings.strategy === 'sequential' ? settings.padding : settings.length;
  if (suffixLength > MAX_FILENAME_BYTES - Buffer.byteLength(`${prefix}.md`)) {
    throw new Error(`Identifier settings for project ${JSON.stringify(project.id)} exceed the ticket filename length limit.`);
  }

  if (settings.strategy === 'sequential') return nextSequentialId(graph, project.id, prefix, settings.padding);

  const alphabet = settings.strategy === 'numeric' ? NUMERIC_ALPHABET : BASE32_ALPHABET;
  for (let attempt = 0; attempt < RANDOM_ID_ATTEMPTS; attempt++) {
    let suffix = '';
    for (let index = 0; index < settings.length; index++) {
      suffix += alphabet.charAt(randomInt(alphabet.length));
    }

    const id = prefix + suffix;
    if (!graph.byId.has(id)) return id;
  }

  throw new Error(`Could not allocate a unique ticket ID for project ${JSON.stringify(project.id)} after ${RANDOM_ID_ATTEMPTS} attempts.`);
}

function nextSequentialId(graph: TicketGraph, projectId: string, prefix: string, padding: number): string {
  let largest = 0n;
  for (const ticket of graph.byId.values()) {
    if (ticket.project !== projectId || !ticket.id.startsWith(prefix)) continue;

    const suffix = ticket.id.slice(prefix.length);
    if (!/^[0-9]+$/u.test(suffix)) continue;

    const sequence = BigInt(suffix);
    if (sequence > largest) largest = sequence;
  }

  let sequence = largest + 1n;
  while (true) {
    const id = prefix + sequence.toString().padStart(padding, '0');
    if (!graph.byId.has(id)) return id;

    sequence++;
  }
}
