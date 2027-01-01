import { expect, test } from 'vitest';
import { pluralProblems } from '#source/checks/plural-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return pluralProblems(parsedSource('fruit.ts', lines.join('\n')));
}

test('a number is not named as a list', () =>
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
  ]));
