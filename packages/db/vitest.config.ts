import { defineConfig } from 'vitest/config';

// Unit tests only: integration tests (*.int.test.ts) run via vitest.integration.config.ts.
export default defineConfig({
  test: {
    name: 'db',
    include: ['**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/*.int.test.ts'],
  },
});
