import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const setupFiles = [fileURLToPath(new URL('./vitest.setup.ts', import.meta.url))];

export default defineConfig({
  test: {
    setupFiles,
    projects: [
      'apps/web',
      {
        extends: true,
        test: {
          name: 'node',
          include: ['apps/{agent,api,mock-ads}/test/**/*.test.ts', 'packages/*/src/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: { name: 'tooling', include: ['tooling/**/*.test.ts'], environment: 'node' },
      },
    ],
  },
});
