import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const verbs = 'get|post|put|patch|delete|all|route';
const hosts = '^(app|api|server|[A-Za-z0-9_]*[Rr]outer)$';
const message =
  'Register routes through defineRoute() from src/http/routeTable.ts, not direct verb calls (ADR-002).';
const useMessage =
  'Do not mount routers with use(); register every route at its full path with defineRoute() and attach routers with attachRouter() from src/http/routeTable.ts (ADR-002).';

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

// Name-independent checks, so v1.get('/x', h), r.post('/x', h), express.Router().get(...) and
// app.use('/v1', v1) are caught too. Hosts matched above are excluded so one call gives one report.
const notNamedHost = `:not([callee.object.name=/${hosts}/]):not([callee.object.type='MemberExpression'][callee.object.property.name=/${hosts}/])`;
const verbCall = `CallExpression${registers}${notNamedHost}[callee.type='MemberExpression'][callee.computed=false][callee.property.name=/^(${verbs})$/]`;
const notPathLiteral = `:not([arguments.0.type='Literal'][arguments.0.value=/^\\x2f/]):not([arguments.0.type='TemplateLiteral'][arguments.0.quasis.0.value.raw=/^\\x2f/])`;
const anyNameSelectors = [
  { selector: `${verbCall}[arguments.0.type='Literal'][arguments.0.value=/^\\x2f/]`, message },
  {
    selector: `${verbCall}[arguments.0.type='TemplateLiteral'][arguments.0.quasis.0.value.raw=/^\\x2f/]`,
    message,
  },
  { selector: `${verbCall}[callee.object.type='CallExpression']${notPathLiteral}`, message },
  {
    selector: `CallExpression[callee.type='MemberExpression'][callee.property.name='use'][arguments.length=2][arguments.0.type=/^(Literal|TemplateLiteral)$/][arguments.1.type='Identifier']:not([arguments.1.name=/[Rr]outer$/])`,
    message: useMessage,
  },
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
        ...anyNameSelectors,
        {
          selector: `CallExpression[callee.property.name='use'] > Identifier.arguments[name=/[Rr]outer$/]`,
          message: useMessage,
        },
      ],
    },
  },
);
