// Enforces docs/RULES.md section 2 (size and simplicity) and part of section 3.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const counted = { skipBlankLines: true, skipComments: true };

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      'seed/**',
      'apps/web/src/components/ui/**',
      'apps/web/next-env.d.ts',
      'apps/e2e/.results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      'max-lines': ['error', { max: 250, ...counted }],
      'max-lines-per-function': ['error', { max: 50, ...counted }],
      complexity: ['error', 10],
      'max-depth': ['error', 3],
      'max-params': ['error', 3],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      'no-console': 'error',
    },
  },
  {
    // React components may reach 120 lines; the web app is browser code.
    files: ['apps/web/**/*.tsx'],
    languageOptions: { globals: { ...globals.browser } },
    rules: { 'max-lines-per-function': ['error', { max: 120, ...counted }] },
  },
  {
    // Test files and contract suites may reach 400 lines, and a describe block is one long function.
    files: ['**/*.test.ts', '**/*.test.tsx', '**/*.contract.ts', 'apps/e2e/tests/**/*.ts'],
    rules: {
      'max-lines': ['error', { max: 400, ...counted }],
      'max-lines-per-function': 'off',
      'max-params': 'off',
    },
  },
  {
    // Scripts and the config files print to the terminal on purpose.
    files: ['scripts/**', 'apps/api/scripts/**', '*.config.*'],
    rules: { 'no-console': 'off' },
  },
  prettier,
);
