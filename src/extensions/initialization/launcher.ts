import { isAbsolute, normalize, sep, win32 } from 'node:path';
import { renderTemplate } from './render.ts';
import { renderGeneratedFile } from './templates.ts';
import type { GeneratedFile, TemplateContext } from './types.ts';

/** Relative path from the launcher directory to the project root. */
export function launcherParent(workspace: string): string {
  return workspace.split('/').map(() => '..').join('/');
}

/** Render the delegation commands without duplicating the launcher template's final newline. */
export function renderLauncherTarget(embedded?: string): string {
  const target = embedded === undefined ? renderTemplate('path.sh') : embeddedTarget(embedded);
  return target.trimEnd();
}

/** Recognize an unchanged embedded launcher when a repeat invocation omits --embedded. */
export function matchesEmbeddedLauncher(file: GeneratedFile, context: TemplateContext, current: Buffer): boolean {
  if (context.embedded !== undefined) return false;

  const path = /^# Embedded checkout: (.+)$/mu.exec(current.toString('utf8'))?.[1];
  if (path === undefined || !validCheckout(path)) return false;

  const expected = renderGeneratedFile(file, { ...context, embedded: path });
  return current.equals(Buffer.from(expected));
}

/** Quote a literal path for a POSIX command, leaving simple paths readable. */
export function shellPath(path: string): string {
  return /^[a-zA-Z0-9_./-]+$/u.test(path) ? path : `'${path.replaceAll("'", "'\\''")}'`;
}

function embeddedTarget(path: string): string {
  if (!validCheckout(path)) {
    throw new Error('--embedded requires a checkout path relative to the project root.');
  }

  const checkout = normalize(path);
  const entry = shellPath(`${checkout.split(sep).join('/')}/dist/cli.js`);
  return renderTemplate('embedded.sh', { checkout: path, entry });
}

function validCheckout(path: string): boolean {
  return path.trim() !== '' && win32.parse(path).root === '' && !isAbsolute(path)
    && normalize(path).split(sep)[0] !== '..' && !/[\r\n\0]/u.test(path);
}
