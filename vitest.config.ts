import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // TEMPORARY: remove once T2/T3 add tests, so a broken include glob cannot pass with zero tests.
    passWithNoTests: true,
    projects: [
      // Placeholder project: vitest errors with "No projects were found" when the
      // globs below match nothing. Remove once apps/* and packages/* have projects.
      { test: { name: 'root', include: [] } },
      'apps/*',
      'packages/*',
    ],
  },
});
