import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      // Placeholder project: vitest errors with "No projects were found" when the
      // globs below match nothing. Remove once packages/* has projects.
      { test: { name: 'root', include: [] } },
      'apps/*',
      'packages/*',
    ],
  },
});
