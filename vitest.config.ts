import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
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
