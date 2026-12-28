import { readFileSync } from 'node:fs';

/** Substitute named placeholders once, keeping shell syntax and user-supplied paths literal. */
export function renderTemplate(name: string, values: Record<string, string> = {}): string {
  const source = readFileSync(new URL(`./templates/${name}.template`, import.meta.url), 'utf8');
  return source.replace(/\{\{(\w+)\}\}/gu, (placeholder: string, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`Missing value for ${placeholder} in ${name}.template.`);

    return value;
  });
}
