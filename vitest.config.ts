import { defineConfig } from 'vitest/config';

const coverageMinimumInPercent = 90;
const limitInMilliseconds = 60_000;

export default defineConfig({
  test: {
    coverage: {
      exclude: ['source/cli.ts'],
      include: ['source/*.ts', 'source/checks/**/*.ts', 'source/stylelint/**/*.ts'],
      provider: 'v8',
      reporter: ['text'],
      thresholds: {
        branches: coverageMinimumInPercent,
        functions: coverageMinimumInPercent,
        lines: coverageMinimumInPercent,
        statements: coverageMinimumInPercent,
      },
    },
    exclude: ['**/node_modules/**'],
    hookTimeout: limitInMilliseconds,
    include: ['tests/**/*.test.ts'],
    sequence: { shuffle: true },
    testTimeout: limitInMilliseconds,
  },
});
