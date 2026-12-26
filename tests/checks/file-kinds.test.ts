import { expect, test } from 'vitest';
import {
  isBrowserTestFile,
  isCopyFile,
  isMainCopyFile,
  isTestFile,
  isUnitTestFile,
} from '#source/checks/file-kinds';
import { defaultConfiguration } from '#source/configuration';

test('the copy is the main file and every file of the copy folders', () => {
  const places = { ...defaultConfiguration(), copyFolders: ['source/texts'] };
  expect(isCopyFile('/shop/source/copy.ts', places)).toBe(true);
  expect(isCopyFile('/shop/source/texts/labels.ts', places)).toBe(true);
  expect(isCopyFile('source/texts/labels.ts', places)).toBe(true);
  expect(isCopyFile('/shop/tests/texts/labels.test.ts', places)).toBe(false);
  expect(isCopyFile('/shop/source/texts-order.ts', places)).toBe(false);
  expect(isCopyFile('/shop/source/texts/labels.ts')).toBe(false);
  expect(isMainCopyFile('/shop/source/copy.ts')).toBe(true);
  expect(isMainCopyFile('/shop/source/texts/labels.ts')).toBe(false);
});

test('a test of a component is a test like any other', () => {
  expect(isTestFile('/shop/source/panel.test.tsx')).toBe(true);
  expect(isUnitTestFile('/shop/tests/panel.test.tsx')).toBe(true);
  expect(isBrowserTestFile('/shop/tests/browser/panel.spec.tsx')).toBe(true);
  expect(isUnitTestFile('/shop/source/panel.tsx')).toBe(false);
});
