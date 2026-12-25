import { expect, test } from 'vitest';
import { tokenNameProblems } from '#source/checks/token-name-rules';

function problemsOf(packageName: string | null, style: string): ReadonlyArray<string> {
  const files = [{ filePath: '/shop/src/styles/tokens.css', text: style }];
  if (packageName != null) {
    files.push({ filePath: '/shop/package.json', text: JSON.stringify({ name: packageName }) });
  }
  return tokenNameProblems('/shop', files);
}

test('a token does not carry the name of the project', () => {
  const style =
    ':root {\n  --grapes-red: red;\n  --green: var(--grapes-red);\n}\n@property --grapes-shop-gap { syntax: "*"; }\n';
  expect(problemsOf('@owner/grapes-shop', style)).toStrictEqual([
    '/shop/src/styles/tokens.css names --grapes-red after the project, write --red',
    '/shop/src/styles/tokens.css names --grapes-shop-gap after the project, write --gap',
  ]);
});

test('a project named after a common word only guards its whole name', () => {
  const style = ':root { --color-red: red; --color-book-red: red; }';
  expect(problemsOf('color-book', style)).toStrictEqual([
    '/shop/src/styles/tokens.css names --color-book-red after the project, write --red',
  ]);
  expect(problemsOf(null, style)).toStrictEqual([]);
  expect(problemsOf('', style)).toStrictEqual([]);
  expect(
    tokenNameProblems('/shop', [{ filePath: '/shop/package.json', text: '{ ' }]),
  ).toStrictEqual([]);
});
