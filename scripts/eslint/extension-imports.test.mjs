import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import { parser } from 'typescript-eslint';
import extensionImports from './extension-imports.mjs';

RuleTester.describe = describe;
RuleTester.it = it;

const command = resolve(import.meta.dirname, '../../src/commands/next/index.ts');
const config = resolve(import.meta.dirname, '../../src/extensions/config/project-context.ts');
const tester = new RuleTester({ languageOptions: { parser } });

tester.run('extension-imports', extensionImports, {
  valid: [
    { filename: command, code: "import { loadProjectContext } from '../../extensions/config/index.ts';" },
    { filename: command, code: "import type { ProjectContext } from '../../extensions/config/index.ts';" },
    { filename: command, code: "import { helper } from '../../extensions/trivial.ts';" },
    { filename: command, code: "import { basename } from 'node:path';" },
    { filename: config, code: "import { resolveWorkspaceDirectory } from './paths.ts';" },
    { filename: config, code: "import { resolveProjectRoot } from '../project-root/index.ts';" },
  ],
  invalid: [
    {
      filename: command,
      code: "import { loadProjectContext } from '../../extensions/config/project-context.ts';",
      errors: [{ messageId: 'privateImport', data: { entryPoint: '../../extensions/config/index.ts' } }],
    },
    ...[
      "import type { ProjectContext } from '../../extensions/config/types.ts';",
      "type Context = import('../../extensions/config/types.ts').ProjectContext;",
      "export { loadProjectContext } from '../../extensions/config/project-context.ts';",
      "export * from '../../extensions/config/project-context.ts';",
      "void import('../../extensions/config/../config/config.ts');",
      'void import(`../../extensions/config/config.ts`);',
      "import policy = require('../../extensions/config/config.ts');",
      "require('../../extensions/config/config.ts');",
    ].map(code => ({
      filename: command,
      code,
      errors: [{ messageId: 'privateImport' }],
    })),
    {
      filename: config,
      code: "import { CONFIGURATION_FILENAME } from '../project-root/config.ts';",
      errors: [{ messageId: 'privateImport' }],
    },
  ],
});
