import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import jest from 'eslint-plugin-jest';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import extensionImports from './scripts/eslint/extension-imports.mjs';

export default defineConfig(
  { ignores: ['dist/**', 'coverage/**', '**/*.tsbuildinfo'] },
  {
    files: ['**/*.{js,mjs,ts}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ['**/*.{js,mjs,ts}'],
    plugins: { 'local-tickets': { rules: { 'extension-imports': extensionImports } } },
    rules: { 'local-tickets/extension-imports': 'error' },
  },
  {
    ...jest.configs['flat/recommended'],
    files: ['src/**/*.test.ts'],
    languageOptions: { globals: {} },
  },
);
