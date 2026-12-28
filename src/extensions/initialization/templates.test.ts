import { expect, test } from '@jest/globals';
import { renderGeneratedFile } from './templates.ts';
import { FilePolicy, type GeneratedFile } from './types.ts';

test('renders the declared template and maps its inputs independently of the destination', () => {
  const guide: GeneratedFile = {
    path: 'CONTRIBUTING.md',
    policy: FilePolicy.replaceWithApproval,
    template: 'AGENTS.md',
    values: ({ launcher }) => ({ launcher: `sh ${launcher}` }),
  };

  const contents = renderGeneratedFile(guide, { workspace: 'tasks', launcher: './tasks/lt', embedded: undefined });
  expect(contents).toContain('sh ./tasks/lt ticket next');
  expect(contents).not.toContain('{{launcher}}');
});

test('a missing mapping reports the template and placeholder', () => {
  const guide: GeneratedFile = {
    path: 'CONTRIBUTING.md',
    policy: FilePolicy.replaceWithApproval,
    template: 'README.md',
    values: () => ({}),
  };

  expect(() => renderGeneratedFile(guide, { workspace: 'work', launcher: './work/lt', embedded: undefined }))
    .toThrow('Missing value for {{launcher}} in README.md.template.');
});
