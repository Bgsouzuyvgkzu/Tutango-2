import { defineConfig } from 'vitest/config';
export default defineConfig({ test: {
  include: ['packages/**/*.test.ts', 'services/**/*.test.ts', 'apps/web/src/whiteboard/**/*.test.ts', 'apps/web/src/lib/lesson-route.test.ts'], environment: 'node',
  // The embedded PostgreSQL engine has a substantial startup footprint. Keep
  // workers bounded so Windows browsers and the database do not compete for RAM.
  maxWorkers: 1, testTimeout: 15000,
} });
