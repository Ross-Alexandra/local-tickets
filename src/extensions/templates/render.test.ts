import { readdirSync, readFileSync } from 'node:fs';
import { sep } from 'node:path';
import { expect, test } from '@jest/globals';
import { renderTemplate, Template } from './index.ts';

const directory = new URL('./templates/', import.meta.url);
const templates = Object.values(Template);

test('every template source is registered exactly once', () => {
  const sources = readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter(path => path.endsWith('.template'))
    .map(path => path.replaceAll(sep, '/'));
  expect(templates.map(template => `${template.path}.template`).sort()).toEqual(sources.sort());
});

test.each(templates)('$path declares exactly the placeholders in its source', ({ path, placeholders }) => {
  const source = readFileSync(new URL(`${path}.template`, directory), 'utf8');
  const names = Array.from(source.matchAll(/\{\{(\w+)\}\}/gu), match => match[1]);
  expect([...new Set(names)].sort()).toEqual([...placeholders].sort());
});

test('substitution keeps shell syntax and placeholder-like values literal', () => {
  const launcher = './{{launcher}}/$&/lt';
  const guide = renderTemplate(Template.agents, { launcher });
  expect(guide).toContain(`${launcher} ticket next`);
  expect(guide).toContain(`${launcher} validate`);
  expect(renderTemplate(Template.pathTarget)).toContain('"$@"');
});

test('missing values identify the source and placeholder even without type checking', () => {
  // @ts-expect-error The launcher template requires both parent and target.
  expect(() => renderTemplate(Template.launcher, { parent: '..' }))
    .toThrow('Missing value for {{target}} in initialization/lt.sh.template.');
});
