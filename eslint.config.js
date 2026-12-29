import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const verbs = 'get|post|put|patch|delete|all|route';

export default defineConfig(
  { ignores: ['**/dist/**', '**/coverage/**', '**/node_modules/**', '**/.venv/**', 'services/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: { process: 'readonly', console: 'readonly' },
    },
  },
  {
    files: ['apps/api/src/**/*.ts'],
    ignores: ['apps/api/src/http/routeTable.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: `CallExpression[callee.type='MemberExpression'][callee.property.name=/^(${verbs})$/][callee.object.name=/^(app|router|[a-zA-Z]*Router)$/]`,
          message:
            'Register routes through defineRoute() from src/http/routeTable.ts, not direct verb calls (ADR-002).',
        },
      ],
    },
  },
);
