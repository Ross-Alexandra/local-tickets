import type { Template } from './config.ts';

/** A source file and placeholder list registered in the template manifest. */
export type RegisteredTemplate = (typeof Template)[keyof typeof Template];

/** Require a value for each placeholder and omit the argument for static templates. */
export type TemplateArguments<T extends RegisteredTemplate> =
  T['placeholders'] extends readonly [] ? [] : [values: Record<T['placeholders'][number], string>];
