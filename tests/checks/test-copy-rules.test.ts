import { expect, test } from 'vitest';
import { testCopyProblems } from '#source/checks/test-copy-rules';

const copyFile = {
  filePath: '/shop/source/copy.ts',
  text: "export const copy = { text: { buy: 'Comprar agora', menu: 'Menu' } } as const;\n",
};

test('a test reads a text of the page from the copy', () => {
  const testFile = {
    filePath: '/shop/tests/browser/home.spec.ts',
    text: "click('Comprar agora');\nexpect(name).toBe('Comprar agora');\nclick('Menu');\n",
  };
  const sourceFile = { filePath: '/shop/source/buy.ts', text: "log('Comprar agora');\n" };
  expect(testCopyProblems([copyFile, testFile, sourceFile])).toStrictEqual([
    '/shop/tests/browser/home.spec.ts writes "Comprar agora" out, read it from source/copy.ts',
  ]);
  expect(testCopyProblems([testFile, sourceFile])).toStrictEqual([]);
});
