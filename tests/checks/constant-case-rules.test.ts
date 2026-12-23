import typescript from 'typescript';
import { expect, test } from 'vitest';
import { constantCaseProblems } from '#source/checks/constant-case-rules';

function problems(text: string): ReadonlyArray<string> {
  const source = typescript.createSourceFile(
    'values.ts',
    text,
    typescript.ScriptTarget.Latest,
    true,
  );
  return constantCaseProblems('values.ts', source);
}

test('a constant in upper case is found, whatever its value and wherever it is', () => {
  const text = [
    "const CHECKOUT_URL = 'https://checkout.example';",
    'export const SIZES = { large: 2, small: 1 };',
    'function inside(): void {',
    '  const DELAY_IN_MILLISECONDS = 300;',
    '}',
    '',
  ].join('\n');
  expect(problems(text)).toEqual([
    'values.ts names the constant CHECKOUT_URL in upper case, write it in camelCase',
    'values.ts names the constant SIZES in upper case, write it in camelCase',
    'values.ts names the constant DELAY_IN_MILLISECONDS in upper case, write it in camelCase',
  ]);
});

test('a constant in camelCase, a component, an enum member, and a route method pass', () => {
  const text = [
    "const siteAddress = 'https://site.example';",
    "const shareImageUrl = siteUrl('/share.jpg');",
    "const Tag = isLink ? 'a' : 'button';",
    "enum Tone { PRIMARY = 'primary' }",
    'export const GET = () => new Response();',
    '',
  ].join('\n');
  expect(problems(text)).toEqual([]);
});
