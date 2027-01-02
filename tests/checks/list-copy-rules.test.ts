import { expect, test } from 'vitest';
import { listCopyProblems } from '#source/checks/list-copy-rules';
import { typedTreeProblems } from '#tests/typed-tree';

const COPY =
  'copies a whole list of groups to add to it on each turn of a loop, group with Map.groupBy() or push into the list';
const declarations = [
  'declare const names: ReadonlyArray<string>;',
  'const groups = new Map<number, ReadonlyArray<string>>();',
];

function copies(lines: ReadonlyArray<string>, fileName = 'fruit.ts'): ReadonlyArray<string> {
  return typedTreeProblems(
    { [fileName]: [declarations, lines].flat().join('\n') },
    listCopyProblems,
  );
}

test('a loop that copies the list of a key to add an item is reported', () =>
  expect(
    copies([
      'for (const name of names) { groups.set(name.length, [...(groups.get(name.length) ?? []), name]); }',
      'for (const name of names) {',
      '  const known = groups.get(name.length) ?? [];',
      '  groups.set(name.length, [...known, name]);',
      '}',
    ]),
  ).toStrictEqual([`fruit.ts:3 ${COPY}`, `fruit.ts:6 ${COPY}`]));

test('a copy outside a loop, or of another list, is left alone', () =>
  expect(
    copies([
      "groups.set(1, [...(groups.get(1) ?? []), 'red']);",
      'const others = new Map<number, ReadonlyArray<string>>();',
      'for (const name of names) { groups.set(name.length, [...(others.get(name.length) ?? []), name]); }',
      'for (const name of names) { groups.set(name.length, [...names.filter((other) => groups.get(other.length) == null), name]); }',
      'for (const name of names) { groups.set(name.length, [name]); }',
      'for (const name of names) { groups.set(name.length, names); }',
    ]),
  ).toStrictEqual([]));

test('a test may copy a list in a loop', () =>
  expect(
    copies(
      [
        'for (const name of names) { groups.set(name.length, [...(groups.get(name.length) ?? []), name]); }',
      ],
      'fruit.test.ts',
    ),
  ).toStrictEqual([]));
