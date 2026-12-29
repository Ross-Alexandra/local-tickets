import { renderTemplate, Template } from '../../extensions/templates/index.ts';
import type { Command } from '../command.ts';
import { globalOptions } from '../global-options.ts';
import type { CommandOptions } from '../options.ts';

/** Render a standalone Bash script that completes registered command paths and flags. */
export function generateBashCompletion(registry: ReadonlyMap<string, Command>): string {
  const cases = [commandCase('', registry, globalOptions)];
  appendCommands(cases, '', registry);

  return renderTemplate(Template.bashCompletion, { commandCases: cases.join('\n') });
}

function appendCommands(cases: string[], parent: string, commands: ReadonlyMap<string, Command>): void {
  for (const [name, command] of commands) {
    const path = parent ? `${parent} ${name}` : name;
    cases.push(commandCase(path, command.subcommands, { ...command.options, help: globalOptions.help }));
    if (command.subcommands) appendCommands(cases, path, command.subcommands);
  }
}

function commandCase(path: string, children: ReadonlyMap<string, Command> | undefined, options: CommandOptions): string {
  const flags: string[] = [];
  const values: string[] = [];
  for (const [name, option] of Object.entries(options)) {
    const names = [`--${name}`];
    if (option.short) names.push(`-${option.short}`);
    flags.push(...names);
    if (option.type === 'string') values.push(...names);
  }

  return `            ${quote(path)})
                children=(${Array.from(children?.keys() ?? [], quote).join(' ')})
                flags=(${flags.map(quote).join(' ')})
                values=(${values.map(quote).join(' ')}) ;;`;
}

function quote(word: string): string {
  return `'${word.replaceAll("'", "'\\''")}'`;
}
