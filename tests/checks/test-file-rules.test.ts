import { expect, test } from 'vitest';
import { testFileProblems } from '#source/checks/test-file-rules';

test('a unit test file is named after the module it tests', () => {
  const filePaths = [
    '/repository/helpers/counted-text.js',
    '/repository/source/checks/css-rules.ts',
    '/repository/source/copy.ts',
    '/repository/tests/browser/faq.spec.ts',
    '/repository/tests/checks/css-rules.test.ts',
    '/repository/tests/copy.test.ts',
    '/repository/tests/helpers/counted-text.test.ts',
    '/repository/tests/style-rules.test.ts',
    '/repository/tests/temporary-files.ts',
  ];
  expect(testFileProblems('/repository', filePaths)).toEqual([
    'tests/style-rules.test.ts must be named after the module it tests, source/style-rules.ts',
  ]);
});
