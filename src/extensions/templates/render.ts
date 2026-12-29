import { readFileSync } from 'node:fs';
import type { RegisteredTemplate, TemplateArguments } from './types.ts';

/**
 * Read a packaged template and substitute named placeholders once, preserving literal shell syntax.
 * @throws If the template cannot be read or a placeholder has no supplied value.
 */
export function renderTemplate<T extends RegisteredTemplate>(template: T, ...args: TemplateArguments<T>): string {
  const filename = `${template.path}.template`;
  const source = readFileSync(new URL(`./templates/${filename}`, import.meta.url), 'utf8');
  const values: Record<string, string> = args[0] ?? {};

  return source.replace(/\{\{(\w+)\}\}/gu, (placeholder: string, key: string) => {
    const value = Object.hasOwn(values, key) ? values[key] : undefined;
    if (value === undefined) throw new Error(`Missing value for ${placeholder} in ${filename}.`);

    return value;
  });
}
