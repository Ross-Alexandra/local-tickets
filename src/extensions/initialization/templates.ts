import { renderTemplate } from './render.ts';
import type { GeneratedFile, TemplateContext } from './types.ts';

/** Render the declared template with only the values selected by its manifest entry. */
export function renderGeneratedFile(file: GeneratedFile, context: TemplateContext): string {
  return renderTemplate(file.template, file.values(context));
}
