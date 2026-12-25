import { expect, test } from 'vitest';
import { testFileProblems, testRunnerProblems } from '#source/checks/test-file-rules';

test('a unit test file is named after the module it tests', () => {
  const filePaths = [
    '/repository/helpers/counted-text.js',
    '/repository/source/checks/css-rules.ts',
    '/repository/source/copy.ts',
    '/repository/source/view.tsx',
    '/repository/tests/browser/faq.spec.ts',
    '/repository/tests/checks/css-rules.test.ts',
    '/repository/tests/copy.test.ts',
    '/repository/tests/helpers/counted-text.test.ts',
    '/repository/tests/panel.test.tsx',
    '/repository/tests/style-rules.test.ts',
    '/repository/tests/temporary-files.ts',
    '/repository/tests/view.test.tsx',
  ];
  expect(testFileProblems('/repository', filePaths)).toStrictEqual([
    'tests/panel.test.tsx must be named after the module it tests, source/panel.tsx',
    'tests/style-rules.test.ts must be named after the module it tests, source/style-rules.ts',
  ]);
});

test('the end of a test file names its runner', () => {
  const browserTest = "import { expect, test } from '@playwright/test';\n";
  const unitTest = "import { expect, test } from 'vitest';\n";
  expect(testRunnerProblems('faq.test.ts', browserTest)).toStrictEqual([
    'faq.test.ts runs in Playwright, end its name in .spec.ts',
  ]);
  expect(testRunnerProblems('faq.spec.ts', unitTest)).toStrictEqual([
    'faq.spec.ts runs in Vitest, end its name in .test.ts',
  ]);
  expect(testRunnerProblems('faq.spec.ts', browserTest)).toStrictEqual([]);
  expect(
    testRunnerProblems('faq.test.ts', `${unitTest}import { chromium } from '@playwright/test';\n`),
  ).toStrictEqual([]);
});
