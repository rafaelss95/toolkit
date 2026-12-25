import { expect, test } from 'vitest';
import { enumMapProblems } from '#source/checks/enum-map-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return enumMapProblems(parsedSource('fruit.ts', lines.join('\n')));
}

test('a map of an enum fails the type check when a member is missing', () => {
  expect(
    problemsOf([
      "const names = { [Fruit.GRAPE]: 'grape', [Fruit.PEAR]: 'pear' };",
      "const colors = { [Fruit.GRAPE]: 'red' } as const;",
    ]),
  ).toStrictEqual([
    'fruit.ts maps Fruit in names without a check, end it with satisfies Record<Fruit, ...>',
    'fruit.ts maps Fruit in colors without a check, end it with satisfies Record<Fruit, ...>',
  ]);
});

test('a checked map, a typed one, and keys that are no enum member are left alone', () => {
  expect(
    problemsOf([
      "const names = { [Fruit.GRAPE]: 'grape' } satisfies Partial<Record<Fruit, string>>;",
      "const colors: Record<Fruit, string> = { [Fruit.GRAPE]: 'red' };",
      "const other = { [key]: 'red', plain: 'blue', ['text']: 1 };",
      'let basket;',
      "const { name } = { name: 'red' };",
    ]),
  ).toStrictEqual([]);
});
