import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const extensionsDirectory = resolve(import.meta.dirname, '../../src/extensions');

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      privateImport: 'Import from this extension’s public entry point ({{ entryPoint }}) instead.',
    },
  },

  create(context) {
    const importer = context.physicalFilename;
    const importerExtension = findExtensionDirectory(importer);

    function checkImport(source) {
      const specifier = readLiteralPath(source);
      if (typeof specifier !== 'string') return;

      // The repository uses file paths for local modules and package names for dependencies.
      if (!specifier.startsWith('./') && !specifier.startsWith('../') && !isAbsolute(specifier)) return;

      const target = resolve(dirname(importer), specifier);
      const targetExtension = findExtensionDirectory(target);
      if (!targetExtension || targetExtension === importerExtension) return;

      const entryPoint = join(targetExtension, 'index.ts');
      if (target === entryPoint) return;

      context.report({
        node: source,
        messageId: 'privateImport',
        data: { entryPoint: relative(dirname(importer), entryPoint).split(sep).join('/') },
      });
    }

    return {
      ImportDeclaration: node => checkImport(node.source),
      ExportNamedDeclaration: node => checkImport(node.source),
      ExportAllDeclaration: node => checkImport(node.source),
      ImportExpression: node => checkImport(node.source),
      'CallExpression[callee.name="require"]': node => checkImport(node.arguments[0]),
      TSImportType: node => checkImport(node.source),
      TSExternalModuleReference: node => checkImport(node.expression),
    };
  },
};

function findExtensionDirectory(filename) {
  const localPath = relative(extensionsDirectory, filename);
  if (isAbsolute(localPath)) return undefined;

  const [directoryName, sibling] = localPath.split(sep);
  if (!directoryName || directoryName === '..' || !sibling) return undefined;

  return join(extensionsDirectory, directoryName);
}

function readLiteralPath(source) {
  if (source?.type === 'Literal' && typeof source.value === 'string') return source.value;
  if (source?.type === 'TemplateLiteral' && source.expressions.length === 0) {
    return source.quasis[0].value.cooked;
  }

  return undefined;
}
