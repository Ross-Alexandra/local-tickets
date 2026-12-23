import { parseArgs, types } from 'node:util';
import { ArgumentResultKind, type ParsedArguments } from './commands/command.ts';

const options = {
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
  root: { type: 'string' },
} as const;

interface Invocation {
  name: string;
  args: string[];
  root: string | undefined;
  helpForInvocation?: true;
}

/** Validate global options and separate the selected command's raw arguments. */
export function parseInvocation(args: string[]): ParsedArguments<Invocation> {
  const { tokens } = parseArgs({ args, options, strict: false, tokens: true });
  const commandToken = tokens.find(token => token.kind === 'positional');
  const globalArgs = args.slice(0, commandToken?.index);

  let values;
  try {
    ({ values } = parseArgs({ args: globalArgs, options }));
  } catch (error) {
    if (!types.isNativeError(error) || error.name !== 'TypeError') throw error;
    return { kind: ArgumentResultKind.error, text: error.message };
  }

  if (values.root?.trim() === '') {
    return { kind: ArgumentResultKind.error, text: '--root requires a non-empty path.' };
  }

  if (values.help && values.version) {
    return { kind: ArgumentResultKind.error, text: 'Use either --help or --version.' };
  }

  const { root } = values;
  if (values.version) {
    if (commandToken) return { kind: ArgumentResultKind.error, text: '--version takes no command.' };

    return { kind: ArgumentResultKind.parsed, values: { name: 'version', args: [], root } };
  }

  const argsAfterCommand = commandToken ? args.slice(commandToken.index + 1) : [];

  // The option terminator lets callers pass help flags as literal arguments.
  const terminator = argsAfterCommand.indexOf('--');
  const commandOptions = terminator === -1 ? argsAfterCommand : argsAfterCommand.slice(0, terminator);
  if (values.help || !commandToken || commandOptions.some(arg => arg === '--help' || arg === '-h')) {
    const firstOption = commandOptions.findIndex(arg => arg.startsWith('-'));
    const path = firstOption === -1 ? commandOptions : commandOptions.slice(0, firstOption);
    return {
      kind: ArgumentResultKind.parsed,
      values: {
        name: 'help',
        args: commandToken ? [commandToken.value, ...path] : [],
        root,
        helpForInvocation: true,
      },
    };
  }

  return { kind: ArgumentResultKind.parsed, values: { name: commandToken.value, args: argsAfterCommand, root } };
}
