import { expect, test } from 'vitest';
import { fileExtensionProblems } from '#source/checks/file-extension-rules';

const extensionTest = ['.endsWith(".', 'css")'].join('');

test('a check uses the file kind helpers instead of a raw extension test', () => {
  expect(fileExtensionProblems('/repository/source/checks/sample.ts', extensionTest)).toEqual([
    `/repository/source/checks/sample.ts uses a raw extension test ${extensionTest}, use a helper from file-kinds.ts`,
  ]);
  expect(fileExtensionProblems('/repository/scripts/run.ts', extensionTest)).toEqual([
    `/repository/scripts/run.ts uses a raw extension test ${extensionTest}, use a helper from file-kinds.ts`,
  ]);
  expect(fileExtensionProblems('/repository/source/checks/file-kinds.ts', extensionTest)).toEqual(
    [],
  );
  expect(fileExtensionProblems('/repository/src/page.ts', extensionTest)).toEqual([]);
});
