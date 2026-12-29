import { ArgumentResultKind, type ParsedArguments } from '../command.ts';

/** Validate the shell name before generating a completion script. */
export function parseCompletionArguments(args: string[]): ParsedArguments<'bash'> {
  if (args.length !== 1 || args[0] !== 'bash') {
    return { kind: ArgumentResultKind.error, text: 'Usage: local-tickets completion bash' };
  }

  return { kind: ArgumentResultKind.parsed, values: args[0] };
}
