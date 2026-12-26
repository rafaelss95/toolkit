import { expect, test } from 'vitest';
import { parsedSource } from '#source/checks/syntax-tree';
import { testConfigurationProblems } from '#source/checks/test-configuration-rules';

test('the browser tests fail on a flaky test and on a focused one', () => {
  expect(
    problems('playwright.config.ts', [
      'export default defineConfig({ failOnFlakyTests: true, forbidOnly: true });',
    ]),
  ).toStrictEqual([]);
  expect(
    problems('playwright.config.ts', [
      'export default defineConfig({ forbidOnly: false, use: { forbidOnly: true } });',
    ]),
  ).toStrictEqual([
    'playwright.config.ts must set failOnFlakyTests to true',
    'playwright.config.ts must set forbidOnly to true',
  ]);
});

test('the unit tests fail under 90% coverage and run in any order', () => {
  expect(
    problems('vitest.config.ts', [
      'const COVERAGE_MINIMUM_IN_PERCENT = 90;',
      'const LIMIT_IN_MILLISECONDS = 60_000;',
      'const MASK = 0xff;',
      'const { folder } = options;',
      'export default defineConfig({ test: {',
      '  coverage: { thresholds: { branches: COVERAGE_MINIMUM_IN_PERCENT, functions: 95, lines: 100, statements: 90 } },',
      '  sequence: { shuffle: true },',
      '} });',
    ]),
  ).toStrictEqual([]);
  expect(
    problems('vitest.config.ts', [
      'export default defineConfig({ test: {',
      '  coverage: { thresholds: { branches: 80, functions: IMPORTED_MINIMUM, "src/**": { branches: 95, lines: 100 } } },',
      '  statements: 100,',
      '} });',
    ]),
  ).toStrictEqual([
    'vitest.config.ts must fail under 90% coverage of branches',
    'vitest.config.ts must fail under 90% coverage of lines',
    'vitest.config.ts must fail under 90% coverage of statements',
    'vitest.config.ts must shuffle the order of the tests',
  ]);
});

test('a low threshold is read through a wrapper', () => {
  expect(
    problems('vitest.config.ts', [
      'const LINE_COVERAGE = 80 satisfies number;',
      'export default defineConfig({ test: {',
      '  coverage: { thresholds: { branches: (80), functions: 90 as const, lines: LINE_COVERAGE, statements: 90 } },',
      '  sequence: { shuffle: true },',
      '} });',
    ]),
  ).toStrictEqual([
    'vitest.config.ts must fail under 90% coverage of branches',
    'vitest.config.ts must fail under 90% coverage of lines',
  ]);
});

test('another file is left alone', () => {
  expect(problems('astro.config.ts', ['export default {};'])).toStrictEqual([]);
});

function problems(filePath: string, lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return testConfigurationProblems(parsedSource(filePath, lines.join('\n')));
}
