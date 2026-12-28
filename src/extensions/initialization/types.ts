import type { DocumentWriteOptions } from '../documents/index.ts';

/** Customizations for the initial project, workspace and generated files. */
export interface InitializationOptions {
  directory?: string;
  project: string;
  title?: string;
  prefix?: string;
  embedded?: string;
  replace: readonly string[];
}

/** A complete file to publish after preflight checks. */
export interface FileChange extends DocumentWriteOptions {
  path: string;
  contents: string;
}

/** Validated changes in creation order. */
export interface InitializationPlan {
  workspace: string;
  directories: string[];
  files: FileChange[];
}

/** How init handles an existing destination. */
export const FilePolicy = {
  createOrValidate: 'createOrValidate',
  seedProject: 'seedProject',
  createIfMissing: 'createIfMissing',
  replaceWithApproval: 'replaceWithApproval',
} as const;

/** A supported workspace file policy. */
export type FilePolicy = (typeof FilePolicy)[keyof typeof FilePolicy];

const policies: readonly string[] = Object.values(FilePolicy);

/** Check a policy name against the supported initialization policies. */
export function isFilePolicy(value: unknown): value is FilePolicy {
  return typeof value === 'string' && policies.includes(value);
}

/** Inputs shared by template mappings. The launcher path is quoted for shell commands. */
export interface TemplateContext {
  readonly workspace: string;
  readonly launcher: string;
  readonly embedded: string | undefined;
}

/** A workspace template that can be regenerated with explicit approval. */
export interface GeneratedFile {
  policy: typeof FilePolicy.replaceWithApproval;
  path: string;
  template: string;
  values: (context: TemplateContext) => Record<string, string>;
  executable?: boolean;
  isCompatible?: (file: GeneratedFile, context: TemplateContext, current: Buffer) => boolean;
}

/** A project document whose portable filename depends on the supplied ID. */
export interface InitialProjectFile {
  policy: typeof FilePolicy.seedProject;
  directory: 'projectsDirectory';
  filename: (id: string) => string | undefined;
}

/** Each policy requires the inputs needed to plan that file. */
export type ManifestFile =
  | { policy: typeof FilePolicy.createOrValidate; path: string }
  | InitialProjectFile
  | {
    policy: typeof FilePolicy.createIfMissing;
    directory: 'ticketsDirectory' | 'projectsDirectory' | 'directory';
    path: string;
    contents: string;
  }
  | GeneratedFile;
