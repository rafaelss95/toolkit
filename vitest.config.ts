import { defineConfig } from 'vitest/config';

const COVERAGE_MINIMUM_IN_PERCENT = 90;
const LIMIT_IN_MILLISECONDS = 60_000;

export default defineConfig({
  test: {
    coverage: {
      exclude: ['source/cli.ts'],
      include: ['source/*.ts', 'source/checks/**/*.ts', 'source/stylelint/**/*.ts'],
      provider: 'v8',
      reporter: ['text'],
      thresholds: {
        branches: COVERAGE_MINIMUM_IN_PERCENT,
        functions: COVERAGE_MINIMUM_IN_PERCENT,
        lines: COVERAGE_MINIMUM_IN_PERCENT,
        statements: COVERAGE_MINIMUM_IN_PERCENT,
      },
    },
    exclude: ['**/node_modules/**'],
    hookTimeout: LIMIT_IN_MILLISECONDS,
    include: ['tests/**/*.test.ts'],
    sequence: { shuffle: true },
    testTimeout: LIMIT_IN_MILLISECONDS,
  },
});
