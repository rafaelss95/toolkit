import typescript from 'typescript';
import { expect, test } from 'vitest';
import { constantCaseProblems } from '#source/checks/constant-case-rules';

function problems(text: string): ReadonlyArray<string> {
  const source = typescript.createSourceFile('values.ts', text, typescript.ScriptTarget.Latest);
  return constantCaseProblems('values.ts', source);
}

test('a fixed value written in the code is named in upper case', () => {
  const text = [
    "const CHECKOUT_URL = 'https://checkout.example';",
    'const DELAY_IN_MILLISECONDS = 300;',
    "const LAUNCH_DATE = new Date('2026-12-01T00:00:00-03:00');",
    'const SHIFT = -Math.trunc((DELAY_IN_MILLISECONDS * 2) / Math.PI);',
    "const eventName = 'checkout_clicked';",
    'const namePattern = /^[a-z]+$/u;',
    ['const tagPattern = new RegExp(`<$', "{TAG_NAME}>`, 'gu');"].join(''),
    'const rawText = String.raw`\\d+`;',
    'const pageCount = 48;',
    '',
  ].join('\n');
  expect(problems(text)).toEqual([
    'values.ts names the fixed value eventName in camelCase',
    'values.ts names the fixed value namePattern in camelCase',
    'values.ts names the fixed value tagPattern in camelCase',
    'values.ts names the fixed value rawText in camelCase',
    'values.ts names the fixed value pageCount in camelCase',
  ]);
});

test('a boolean, a list, an object, or a computed value is named in camelCase', () => {
  const text = [
    'const isPreview = false;',
    "const levels = ['simple', 'detailed'] as const;",
    "const userPattern = new RegExp(userText, 'u');",
    "const rootFolder = join(process.cwd(), 'src');",
    'const SIZES = { large: 2, small: 1 };',
    'const VISIT_SEARCH = location.search;',
    'export const GET = () => new Response();',
    'function inside(): void {',
    '  const localCount = 2;',
    '}',
    '',
  ].join('\n');
  expect(problems(text)).toEqual([
    'values.ts names SIZES in upper case, but its value is not fixed',
    'values.ts names VISIT_SEARCH in upper case, but its value is not fixed',
  ]);
});
