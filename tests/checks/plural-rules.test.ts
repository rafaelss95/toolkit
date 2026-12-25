import { expect, test } from 'vitest';
import { pluralProblems } from '#source/checks/plural-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return pluralProblems(parsedSource('fruit.ts', lines.join('\n')));
}

test('a list of named items has a plural name', () => {
  expect(
    problemsOf([
      "const grape = ['red', 'white'] as const;",
      "const FRUIT_GLASS = ['tall', 'short'] satisfies ReadonlyArray<string>;",
      "const basket = [{ name: 'red' }, { name: 'white' }];",
      "const pageHeading = ['red', 'white'];",
    ]),
  ).toStrictEqual([
    'fruit.ts names the list grape in the singular',
    'fruit.ts names the list FRUIT_GLASS in the singular',
    'fruit.ts names the list basket in the singular',
    'fruit.ts names the list pageHeading in the singular',
  ]);
});

test('a plural, a collective word, a measure, a point, and what is not a list are left alone', () => {
  expect(
    problemsOf([
      "const grapes = ['red', 'white'] as const;",
      "const harvestOrder = ['red', 'white'] as const;",
      "const children = ['red', 'white'];",
      "const allowed = ['red', 'white'];",
      "const gapsInPixels = ['2px', '4px'];",
      'const center = [10, 20];',
      'const corner = [left, top + 1];',
      "const grape = ['red'];",
      "const { name } = ['red', 'white'];",
      "const label = ['red', 'white'].join(' ');",
      'let basket;',
    ]),
  ).toStrictEqual([]);
});

test('a number is not named as a list', () => {
  expect(
    problemsOf([
      'function fill(baskets: number, seconds: number, radius: number): void {}',
      'type Harvest = { grapes: number; pearCount: number; widthInPixels: number; areaInSquareMeters: number };',
      'let vines: number = 3;',
      'const status: number = 200;',
      'type Shelf = { jars: number[] };',
    ]),
  ).toStrictEqual([
    'fruit.ts names the number baskets as a list, end it in Count',
    'fruit.ts names the number grapes as a list, end it in Count',
    'fruit.ts names the number vines as a list, end it in Count',
  ]);
});
