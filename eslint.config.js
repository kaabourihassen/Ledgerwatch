import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const verbs = 'get|post|put|patch|delete|all|route';
const hosts = '^(app|api|server|[A-Za-z0-9_]*[Rr]outer)$';
const message =
  'Register routes through defineRoute() from src/http/routeTable.ts, not direct verb calls (ADR-002).';

// A single-argument get() reads a setting (app.get('trust proxy')); it registers no route.
const registers = `:not([callee.property.name='get'][arguments.length=1]):not([callee.property.value='get'][arguments.length=1])`;

const call = (object, property) =>
  `CallExpression${registers}[callee.type='MemberExpression']${object}${property}`;

const objects = [
  `[callee.object.name=/${hosts}/]`, // app.get, v1Router.get
  `[callee.object.type='MemberExpression'][callee.object.property.name=/${hosts}/]`, // this.app.get
];
const properties = [
  `[callee.computed=false][callee.property.name=/^(${verbs})$/]`, // app.get
  `[callee.computed=true][callee.property.value=/^(${verbs})$/]`, // app['get']
];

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
        ...objects.flatMap((o) => properties.map((p) => ({ selector: call(o, p), message }))),
        {
          selector: `CallExpression[callee.property.name='use'] > Identifier.arguments[name=/[Rr]outer$/]`,
          message: 'Mount routers with mountRouter() from src/http/routeTable.ts, not use() (ADR-002).',
        },
      ],
    },
  },
);
