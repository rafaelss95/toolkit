import { expect, test } from 'vitest';
import { textComparisonProblems } from '#source/checks/text-comparison-rules';
import { typedTreeProblems } from '#tests/typed-tree';

const PLACE_PATTERN = /^(\S+) compares texts with (\S+), .+$/u;

test('two texts are never compared by order', () => {
  const text = [
    'export function hadBirthday(today: string, birthday: string): boolean {',
    '  return today.trim() >= birthday;',
    '}',
    'export function isInOrder(names: ReadonlyArray<string>): boolean {',
    "  return names.every((name, index) => index === 0 || (names[index - 1] ?? '') <= name);",
    '}',
    'export const isBefore = (one: string, other: string): boolean => one < other;',
    'export const isAfter = (one: string, other: string): boolean => one > other;',
    '',
  ].join('\n');
  expect(places({ 'texts.ts': text })).toStrictEqual([
    'texts.ts:2 >=',
    'texts.ts:5 <=',
    'texts.ts:7 <',
    'texts.ts:8 >',
  ]);
});

test('a text is found inside an enum, a type parameter, a union, and a type of its own', () => {
  const text = [
    "enum Tone { PRIMARY = 'primary', SECONDARY = 'secondary' }",
    "type Day = string & { kind: 'day' };",
    'export const isTone = (one: Tone, other: Tone): boolean => one < other;',
    'export const isDay = (one: Day, other: Day): boolean => one < other;',
    'export function isAny<T extends string>(one: T, other: T): boolean {',
    '  return one < other;',
    '}',
    'export function isEither(one: number | string, other: number | string): boolean {',
    '  return one < other;',
    '}',
    '',
  ].join('\n');
  expect(places({ 'texts.ts': text })).toStrictEqual([
    'texts.ts:3 <',
    'texts.ts:4 <',
    'texts.ts:6 <',
    'texts.ts:9 <',
  ]);
});

test('numbers and dates are compared by order, and texts by equality', () => {
  const text = [
    'export const isLate = (one: Date, other: Date): boolean => one > other;',
    'export const isLong = (name: string): boolean => name.length > 2;',
    'export const isLarge = (one: bigint, other: bigint): boolean => one >= other;',
    'export const isSame = (one: string, other: string): boolean => one === other;',
    'export const isUnknown = (one: any, other: any): boolean => one > other;',
    '',
  ].join('\n');
  expect(places({ 'values.ts': text })).toStrictEqual([]);
});

test('every part of a component is read, with the line it has in the file', () => {
  const component = [
    '---',
    'type Props = { label: Label; today: string };',
    '',
    'const { label, today } = Astro.props;',
    'const isOpen = label.closesOn >= today;',
    '---',
    '<!-- The days',
    'of a label -->',
    '<style>',
    '  p > b { color: red; }',
    '</style>',
    '{label.days.map((day) => day > today && <p hidden={isOpen}>{day}</p>)}',
    '<script>',
    '  const day = document.title;',
    "  document.body.hidden = day < '2026';",
    '</script>',
    '',
  ].join('\n');
  expect(
    places({
      'Label.astro': component,
      'astro.d.ts': "declare module 'astro' { export type AstroGlobal<T> = { props: T }; }\n",
      'document.d.ts': 'declare const document: { body: { hidden: boolean }; title: string };\n',
      'label.d.ts': 'type Label = { closesOn: string; days: string[] };\n',
    }),
  ).toStrictEqual(['Label.astro:5 >=', 'Label.astro:12 >', 'Label.astro:15 <']);
});

test('a generic function in the frontmatter does not hide what comes after it', () => {
  const component = [
    '---',
    'const firstOf = <T>(items: ReadonlyArray<T>): T | undefined => items.at(0);',
    "const day = String(firstOf<string>(['2026']));",
    "const isLate = day > '2025';",
    '---',
    "<p hidden={isLate}>{day < '2027' && day}</p>",
    '',
  ].join('\n');
  expect(places({ 'Label.astro': component })).toStrictEqual([
    'Label.astro:4 >',
    'Label.astro:6 <',
  ]);
});

test('a script in TSX is read with its elements', () => {
  const component = [
    '<script lang="tsx">',
    "  const day = '2026';",
    '  export const Label = () => <p>{day} > {day > "2025"}</p>;',
    '</script>',
    '',
  ].join('\n');
  expect(places({ 'Label.astro': component })).toStrictEqual(['Label.astro:3 >']);
});

test('two scripts that give a constant the same name do not mix its type', () => {
  const component = [
    '<script>',
    "  const day = 'Monday';",
    '  console.log(day);',
    '</script>',
    '<script>',
    '  const day = Date.now();',
    '  console.log(day > 1);',
    '</script>',
    '',
  ].join('\n');
  expect(places({ 'Label.astro': component })).toStrictEqual([]);
});

function places(files: Readonly<Record<string, string>>): ReadonlyArray<string> {
  return typedTreeProblems(files, textComparisonProblems).map((problem) =>
    problem.replace(PLACE_PATTERN, '$1 $2'),
  );
}
