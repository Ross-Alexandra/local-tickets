import { ArgumentResultKind } from './command.ts';

/** Parse one nonblank document ID and the optional JSON flag, or return undefined for invalid operands. */
export function parseDocumentId(
  { positionals, values }: { positionals: readonly string[]; values: { json?: boolean } },
): { kind: typeof ArgumentResultKind.parsed; values: { id: string; json: boolean } } | undefined {
  const [id] = positionals;
  if (positionals.length !== 1 || id === undefined || id.trim() === '') return undefined;

  return { kind: ArgumentResultKind.parsed, values: { id, json: values.json ?? false } };
}
