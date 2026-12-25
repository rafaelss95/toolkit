import { expect, test } from 'vitest';
import { comparatorProblems } from '#source/checks/comparator-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return comparatorProblems(parsedSource('fruit.ts', lines.join('\n')));
}

test('a comparator takes one and other', () => {
  expect(
    problemsOf([
      'function bySize(left: number, right: number): number { return left - right; }',
      'const byName = (first: string, second: string): number => first.localeCompare(second);',
      'function compareFruits(apple: string, pear: string): number { return 0; }',
      'sizes.toSorted(bySize);',
      'names.sort(byName);',
      'sizes.sort((left, right) => left - right);',
    ]),
  ).toStrictEqual([
    'fruit.ts names the parameters of bySize left and right instead of one and other',
    'fruit.ts names the parameters of byName first and second instead of one and other',
    'fruit.ts names the parameters of compareFruits apple and pear instead of one and other',
    'fruit.ts names the parameters of the comparator left and right instead of one and other',
  ]);
});

test('the right names, another function, and an inline comparator are left alone', () => {
  expect(
    problemsOf([
      'function bySize(one: number, other: number): number { return one - other; }',
      'function add(left: number, right: number): number { return left + right; }',
      'const comparison = 3;',
      'function compareWithMarket(fruit: Fruit, market: Market): number { return 0; }',
      'sizes.toSorted(bySize);',
      'sizes.toSorted((one, other) => one - other);',
      'sizes.sort();',
      'add(1, 2);',
    ]),
  ).toStrictEqual([]);
});
