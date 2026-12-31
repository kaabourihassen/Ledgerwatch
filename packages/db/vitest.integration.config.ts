import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'db-integration',
    include: ['test/**/*.int.test.ts'],
    globalSetup: ['../../test/setup/mongo.global-setup.ts'],
    testTimeout: 20000,
    hookTimeout: 60000,
  },
});
