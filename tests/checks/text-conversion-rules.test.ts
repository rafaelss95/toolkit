import { expect, test } from 'vitest';
import { textConversionProblems } from '#source/checks/text-conversion-rules';
import { typedTreeProblems } from '#tests/typed-tree';

const PLACE_PATTERN = /^(\S+) reads a text with ([^,]+), .+$/u;

test('a text becomes a number only through the helper', () => {
  const text = [
    'export const countOf = (text: string): number => Number(text);',
    'export const sizeOf = (text?: string): number => Number(text ?? 0);',
    'export const valueOf = (value: unknown): number => Number(value);',
    'export const colorOf = (text: string): number => Number.parseInt(text, 16);',
    'export const shareOf = (text: string): number => Number.parseFloat(text);',
    "export const numbersOf = (text: string): number[] => text.split(',').map(Number);",
    'export const digitsOf = (text: string): number[] => Array.from(text, Number);',
    'export const valuesOf = (values: unknown[]): number[] => values.map(Number);',
    "export const sharesOf = (text: string): number[] => text.split(',').map(Number.parseFloat);",
    'export const amountOf = (text: string): number => +text;',
    '',
  ].join('\n');
  expect(places({ 'numbers.ts': text })).toStrictEqual([
    'numbers.ts:1 Number',
    'numbers.ts:2 Number',
    'numbers.ts:3 Number',
    'numbers.ts:4 Number.parseInt',
    'numbers.ts:5 Number.parseFloat',
    'numbers.ts:6 Number',
    'numbers.ts:7 Number',
    'numbers.ts:8 Number',
    'numbers.ts:9 Number.parseFloat',
    'numbers.ts:10 +',
  ]);
});

test('a text becomes a date only through the helper', () => {
  const text = [
    "export const UPDATED_AT = new Date('2026-12-23T12:00:00-03:00');",
    'export const momentOf = (text: string): number => Date.parse(text);',
    'export const dayOf = (value: number | string): Date => new Date(value);',
    'export const anyOf = (value: any): Date => new Date(value);',
    '',
  ].join('\n');
  expect(places({ 'dates.ts': text })).toStrictEqual([
    'dates.ts:1 new Date',
    'dates.ts:2 Date.parse',
    'dates.ts:3 new Date',
    'dates.ts:4 new Date',
  ]);
});

test('a number, a date, and the present are no text', () => {
  const text = [
    'export const now = (): Date => new Date();',
    'export const later = (moment: Date): Date => new Date(moment.getTime() + 1);',
    'export const christmas = (year: number): Date => new Date(year, 11, 25);',
    'export const flagOf = (isOpen: boolean): number => Number(isOpen);',
    'export const smallOf = (large: bigint): number => Number(large);',
    'export const isWhole = (amount: number): boolean => Number.isSafeInteger(amount);',
    'export const nothing = (): number => Number();',
    'export const marksOf = (areDone: boolean[]): number[] => areDone.map(Number);',
    'export const timesOf = (days: Date[]): number[] => Array.from(days, Number);',
    'export const opposite = (amount: number): number => -amount;',
    '',
  ].join('\n');
  expect(places({ 'values.ts': text })).toStrictEqual([]);
});

test('a component is read in its frontmatter, its markup, and its scripts', () => {
  const component = [
    '---',
    "const updatedAt = new Date('2026-12-23');",
    "const prices = ['1'];",
    '---',
    '<p>{updatedAt.getTime()} {prices.map((price) => Number(price))}</p>',
    '<script>',
    "  export const price = Number('1');",
    '</script>',
    '',
  ].join('\n');
  expect(places({ 'Label.astro': component })).toStrictEqual([
    'Label.astro:2 new Date',
    'Label.astro:5 Number',
    'Label.astro:7 Number',
  ]);
});

test('a function that runs inside the page and a test have no import to use', () => {
  const pageText = [
    'type Page = { evaluate: <T>(run: (() => T) | string) => T };',
    'export const read = (page: Page): number => page.evaluate(() => Number("1"));',
    'export const readNamed = (page: Page): number => page.evaluate(sizeOf);',
    'export const readAlias = (page: Page): number => page.evaluate(widthAlias);',
    'const width = (): number => Number("1");',
    'const widthAlias = width;',
    'export const readRing = (page: Page): unknown => page.evaluate(one);',
    'const one: any = other;',
    'const other: any = one;',
    'function sizeOf(): number {',
    '  return Number("1");',
    '}',
    '',
  ].join('\n');
  const testText = "export const DAY = new Date('2026-12-25');\n";
  expect(places({ 'day.test.ts': testText, 'page.ts': pageText })).toStrictEqual([]);
});

test('the problem names the helper that takes the place of the conversion', () => {
  const text = [
    'export const colorOf = (text: string): number => Number.parseInt(text, 16);',
    'export const countOf = (text: string): number => Number(text);',
    'export const momentOf = (text: string): number => Date.parse(text);',
    '',
  ].join('\n');
  const [color = '', count = '', moment = ''] = typedTreeProblems(
    { 'texts.ts': text },
    textConversionProblems,
  );
  expect(color).toContain('hexadecimalFrom of @rafaelss95/toolkit/parsed-number');
  expect(count).toContain('numberFrom of @rafaelss95/toolkit/parsed-number');
  expect(moment).toContain('instantFrom of @rafaelss95/toolkit/parsed-date');
});

function places(files: Readonly<Record<string, string>>): ReadonlyArray<string> {
  return typedTreeProblems(files, textConversionProblems).map((problem) =>
    problem.replace(PLACE_PATTERN, '$1 $2'),
  );
}
