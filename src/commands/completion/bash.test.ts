import { execFileSync } from 'node:child_process';
import { expect, test } from '@jest/globals';
import type { Command } from '../command.ts';
import { globalOptions } from '../global-options.ts';
import { commands } from '../index.ts';
import type { CommandOptions } from '../options.ts';
import { generateBashCompletion } from './bash.ts';

const script = generateBashCompletion(commands);

test('Bash registers the same function for the executable and launcher', () => {
  execFileSync('bash', ['-n', '-c', script]);
  const registrations = execFileSync('bash', ['--noprofile', '--norc', '-c', script + 'complete -p local-tickets ./work/lt'], {
    encoding: 'utf8',
  });
  expect(registrations).toContain('-F _local_tickets_complete local-tickets');
  expect(registrations).toContain('-F _local_tickets_complete ./work/lt');
});

test('Bash completes the registry and global flags', () => {
  expect(complete('')).toEqual([...commands.keys()]);
  expect(complete('-')).toEqual(flags(globalOptions));
});

checkCommands([], commands);

test.each([
  { words: ['ti'], matches: ['ticket'] },
  { words: ['ticket', 'ne'], matches: ['next'] },
  { words: ['ticket', 'list', '--rea'], matches: ['--ready'] },
  { words: ['project', 'list', '--rea'], matches: [] },
  { words: ['help', 'ticket', 'ne'], matches: ['next'] },
  { words: ['-h', 'project', 'li'], matches: ['list'] },
  { words: ['completion', ''], matches: ['bash'] },
  { words: ['completion', 'bash', ''], matches: [] },
  { words: ['--root', ''], matches: [] },
  { words: ['--root', 'my project', 'ti'], matches: ['ticket'] },
  { words: ['--root=here', 'ti'], matches: ['ticket'] },
  { words: ['--root', '=', 'here', 'ti'], matches: ['ticket'] },
  { words: ['ticket', 'list', '--project', '-'], matches: [] },
  { words: ['ticket', 'list', '--project', 'setup', '--js'], matches: ['--json'] },
  { words: ['ticket', 'list', '--', '-'], matches: [] },
  { words: ['missing', '-'], matches: [] },
  { words: ['ticket', 'missing', '-'], matches: [] },
])('completes $words', ({ words, matches }) => {
  expect(complete(...words)).toEqual(matches);
});

function checkCommands(parent: string[], entries: ReadonlyMap<string, Command>): void {
  for (const [name, command] of entries) {
    const path = [...parent, name];
    test(`completes options for ${path.join(' ')}`, () => {
      const expected = name === 'help' ? [] : [...flags(command.options ?? {}), '--help', '-h'];
      expect(complete(...path, '-')).toEqual(expected);
    });

    const children = command.subcommands;
    if (children) {
      test(`completes subcommands of ${path.join(' ')}`, () => {
        expect(complete(...path, '')).toEqual([...children.keys()]);
        expect(complete('help', ...path, '')).toEqual([...children.keys()]);
      });
      checkCommands(path, children);
    }
  }
}

function flags(options: CommandOptions): string[] {
  return Object.entries(options).flatMap(([name, option]) =>
    option.short ? [`--${name}`, `-${option.short}`] : [`--${name}`],
  );
}

function complete(...words: string[]): string[] {
  const output = execFileSync('bash', ['--noprofile', '--norc', '-c', `
    ${script}
    COMP_WORDS=("$0" "$@")
    COMP_CWORD=$#
    _local_tickets_complete
    printf '%s\\n' "\${COMPREPLY[@]}"
  `, 'local-tickets', ...words], { encoding: 'utf8' });

  return output.trim().split('\n').filter(Boolean);
}
