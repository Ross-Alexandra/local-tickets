import { parseArgs, types } from 'node:util';
import { ArgumentResultKind, type ParsedArguments } from './commands/command.ts';
import { globalOptionNames, globalOptions } from './commands/global-options.ts';
import type { CommandOption } from './commands/options.ts';

interface Invocation {
  name: string;
  args: string[];
  root: string | undefined;
  helpForInvocation?: true;
}

/** Validate global options and separate the selected command's raw arguments. */
export function parseInvocation(args: string[]): ParsedArguments<Invocation> {
  const { tokens } = parseArgs({ args, options: globalOptions, strict: false, tokens: true });
  const commandToken = tokens.find(token => token.kind === 'positional');
  const globalArgs = args.slice(0, commandToken?.index);

  let values;
  try {
    ({ values } = parseArgs({ args: globalArgs, options: globalOptions }));
  } catch (error) {
    if (!types.isNativeError(error) || error.name !== 'TypeError') throw error;
    return { kind: ArgumentResultKind.error, text: error.message };
  }

  const { [globalOptionNames.root]: root, [globalOptionNames.help]: help, [globalOptionNames.version]: version } = values;
  if (root?.trim() === '') {
    return { kind: ArgumentResultKind.error, text: `--${globalOptionNames.root} requires a non-empty path.` };
  }

  if (help && version) {
    return {
      kind: ArgumentResultKind.error,
      text: `Use either --${globalOptionNames.help} or --${globalOptionNames.version}.`,
    };
  }

  if (version) {
    if (commandToken) return { kind: ArgumentResultKind.error, text: `--${globalOptionNames.version} takes no command.` };

    return { kind: ArgumentResultKind.parsed, values: { name: 'version', args: [], root } };
  }

  const argsAfterCommand = commandToken ? args.slice(commandToken.index + 1) : [];

  // The option terminator lets callers pass help flags as literal arguments.
  const terminator = argsAfterCommand.indexOf('--');
  const commandOptions = terminator === -1 ? argsAfterCommand : argsAfterCommand.slice(0, terminator);
  if (help || !commandToken || commandOptions.some(isHelpFlag)) {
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

function isHelpFlag(arg: string): boolean {
  const option: CommandOption = globalOptions[globalOptionNames.help];
  return arg === `--${globalOptionNames.help}` || (option.short !== undefined && arg === `-${option.short}`);
}
