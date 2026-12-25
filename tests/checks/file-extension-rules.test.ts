import { expect, test } from 'vitest';
import { fileExtensionProblems } from '#source/checks/file-extension-rules';

const EXTENSION_TEST = '.endsWith(".css")';

test('a check uses the file kind helpers instead of a raw extension test', () => {
  expect(
    fileExtensionProblems('/repository/source/checks/sample.ts', EXTENSION_TEST),
  ).toStrictEqual([
    `/repository/source/checks/sample.ts uses a raw extension test ${EXTENSION_TEST}, use a helper from file-kinds.ts`,
  ]);
  expect(fileExtensionProblems('/repository/scripts/run.ts', EXTENSION_TEST)).toStrictEqual([
    `/repository/scripts/run.ts uses a raw extension test ${EXTENSION_TEST}, use a helper from file-kinds.ts`,
  ]);
  expect(
    fileExtensionProblems('/repository/source/checks/file-kinds.ts', EXTENSION_TEST),
  ).toStrictEqual([]);
  expect(fileExtensionProblems('/repository/src/page.ts', EXTENSION_TEST)).toStrictEqual([]);
});
