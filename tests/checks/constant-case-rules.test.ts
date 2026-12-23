import typescript from 'typescript';
import { expect, test } from 'vitest';
import { constantCaseProblems } from '#source/checks/constant-case-rules';

function problems(text: string): ReadonlyArray<string> {
  const source = typescript.createSourceFile('values.ts', text, typescript.ScriptTarget.Latest);
  return constantCaseProblems('values.ts', source);
}

test('a fixed number, a date, and a pattern are named in upper case', () => {
  const text = [
    'const DELAY_IN_MILLISECONDS = 300;',
    "const LAUNCH_DATE = new Date('2026-12-01T00:00:00-03:00');",
    'const SHIFT = -Math.trunc((DELAY_IN_MILLISECONDS * 2) / Math.PI);',
    'const NAME_PATTERN = /^[a-z]+$/u;',
    "const USER_PATTERN = new RegExp(userText, 'u');",
    'const pageCount = 48;',
    "const launchDate = new Date('2026-12-01T00:00:00-03:00');",
    'const namePattern = /^[a-z]+$/u;',
    "const userPattern = new RegExp(userText, 'u');",
    '',
  ].join('\n');
  expect(problems(text)).toEqual([
    'values.ts names the number, date, or pattern pageCount in camelCase',
    'values.ts names the number, date, or pattern launchDate in camelCase',
    'values.ts names the number, date, or pattern namePattern in camelCase',
    'values.ts names the number, date, or pattern userPattern in camelCase',
  ]);
});

test('a text is named in camelCase, written whole or built from another one', () => {
  const text = [
    "const siteAddress = 'https://site.example';",
    ['const shareUrl = `$', '{siteAddress}/share.jpg`;'].join(''),
    'const rawText = String.raw`\\d+`;',
    "const CHECKOUT_URL = 'https://checkout.example';",
    '',
  ].join('\n');
  expect(problems(text)).toEqual([
    'values.ts names CHECKOUT_URL in upper case, which is for numbers, dates, and patterns',
  ]);
});

test('a boolean, a list, an object, or a computed value is named in camelCase', () => {
  const text = [
    'const isPreview = false;',
    "const levels = ['simple', 'detailed'] as const;",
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
    'values.ts names SIZES in upper case, which is for numbers, dates, and patterns',
    'values.ts names VISIT_SEARCH in upper case, which is for numbers, dates, and patterns',
  ]);
});
