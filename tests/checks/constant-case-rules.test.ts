import { join } from 'node:path';
import { expect, test } from 'vitest';
import { constantCaseProblems } from '#source/checks/constant-case-rules';
import { writeTree } from '#tests/temporary-files';

function problems(files: Readonly<Record<string, string>>): ReadonlyArray<string> {
  const root = writeTree({
    'tsconfig.json': JSON.stringify({
      compilerOptions: { lib: ['es2022'], strict: true, types: [] },
      include: ['*.ts'],
    }),
    ...files,
  });
  return constantCaseProblems(root).map((problem) => problem.replace(join(root, '/'), ''));
}

test('a single value at the top level is named in upper case, also when it is worked out', () => {
  const text = [
    "export const SITE_ADDRESS = 'https://site.example';",
    'export const pageCount = 48;',
    'const isPreview = pageCount > 1;',
    'const launchDate = new Date(0);',
    'const namePattern = /^[a-z]+$/u;',
    'const sharePath = sharePathOf(SITE_ADDRESS);',
    'function sharePathOf(address: string): string | null {',
    '  return isPreview || namePattern.test(address) ? null : launchDate.toISOString();',
    '}',
    'export const shareText = String(sharePath);',
    '',
  ].join('\n');
  expect(problems({ 'values.ts': text })).toStrictEqual([
    'values.ts names the top level value pageCount in camelCase, write it in upper case',
    'values.ts names the top level value isPreview in camelCase, write it in upper case',
    'values.ts names the top level value launchDate in camelCase, write it in upper case',
    'values.ts names the top level value namePattern in camelCase, write it in upper case',
    'values.ts names the top level value sharePath in camelCase, write it in upper case',
    'values.ts names the top level value shareText in camelCase, write it in upper case',
  ]);
});

test('an object, a list, a set, and a map are named in camelCase', () => {
  const text = [
    "export const store = { name: 'Shop' };",
    "export const levels = ['simple', 'detailed'] as const;",
    'export const SIZES = { large: 2, small: 1 };',
    'export const NAMES = new Set<string>();',
    'export const PRICES = new Map<string, number>();',
    '',
  ].join('\n');
  expect(problems({ 'values.ts': text })).toStrictEqual([
    'values.ts names SIZES in upper case, which is not for a list, an object, or a function',
    'values.ts names NAMES in upper case, which is not for a list, an object, or a function',
    'values.ts names PRICES in upper case, which is not for a list, an object, or a function',
  ]);
});

test('a name that a framework asks for and a value without a known type are left out', () => {
  const text = [
    "import { settings } from 'missing-package';",
    'export const GET = () => new Response();',
    'export const prerender = false;',
    'export const mode = settings.mode;',
    '',
  ].join('\n');
  expect(problems({ 'route.ts': text })).toStrictEqual([]);
});

test('a constant inside a function or a component is named in camelCase', () => {
  const script = [
    'export function total(): number {',
    '  const ITEM_COUNT = 2;',
    '  const price = 3;',
    '  return ITEM_COUNT * price;',
    '}',
    '',
  ].join('\n');
  const component = "---\nconst VIEW_BOX = '0 0 24 24';\nconst title = 'Star';\n---\n<svg />\n";
  expect(
    problems({ 'Plain.astro': '<p />\n', 'Star.astro': component, 'total.ts': script }),
  ).toStrictEqual([
    'Star.astro names VIEW_BOX in upper case, but it is not at the top level of a module',
    'total.ts names ITEM_COUNT in upper case, but it is not at the top level of a module',
  ]);
});

test('an enum member is a single value, and a constructor is not', () => {
  const text = [
    "enum Tone { PRIMARY = 'primary', SECONDARY = 'secondary' }",
    "enum Level { SIMPLE = 'simple' }",
    'enum Step { FIRST = 1, SECOND = String(1).length }',
    'export const tone = Tone.PRIMARY;',
    'export const level = Level.SIMPLE;',
    'export const step = Step.SECOND;',
    'export const DATE_CLASS = Date;',
    'export const PATTERN_CLASS = RegExp;',
    '',
  ].join('\n');
  expect(problems({ 'values.ts': text })).toStrictEqual([
    'values.ts names the top level value tone in camelCase, write it in upper case',
    'values.ts names the top level value level in camelCase, write it in upper case',
    'values.ts names the top level value step in camelCase, write it in upper case',
    'values.ts names DATE_CLASS in upper case, which is not for a list, an object, or a function',
    'values.ts names PATTERN_CLASS in upper case, which is not for a list, an object, or a function',
  ]);
});

test('a script in JavaScript, outside the settings, or inside a component is read too', () => {
  const component = [
    '<p />',
    '<script>',
    '  const shopName = String(document.title);',
    '</script>',
    '',
  ].join('\n');
  expect(
    problems({
      'Shop.astro': component,
      'counted.js': 'export const pageCount = 48;\n',
      'scripts/other.ts': 'export const otherCount = 2;\n',
    }),
  ).toStrictEqual([
    'counted.js names the top level value pageCount in camelCase, write it in upper case',
    'scripts/other.ts names the top level value otherCount in camelCase, write it in upper case',
    'Shop.astro names the top level value shopName in camelCase, write it in upper case',
  ]);
});
