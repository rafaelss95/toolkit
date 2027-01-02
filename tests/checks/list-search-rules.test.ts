import { expect, test } from 'vitest';
import { listSearchProblems } from '#source/checks/list-search-rules';
import { typedTreeProblems } from '#tests/typed-tree';

const BASKETS_PATH = './baskets';
const PROBLEM_PATTERN = /^\w+\.ts:\d+ goes through (?<list>.+) again on each turn of a loop, /u;
const declarations = [
  "enum Color { GREEN = 'green', RED = 'red' }",
  'type Grape = { color: Color; id: string; row: number };',
  'declare const grapes: ReadonlyArray<Grape>;',
  'declare const names: ReadonlyArray<string>;',
  'declare const rows: ReadonlyArray<number>;',
];

function searches(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return typedTreeProblems(
    { 'fruit.ts': [declarations, lines].flat().join('\n') },
    listSearchProblems,
  ).map((problem) => problem.replace(PROBLEM_PATTERN, '$<list>: '));
}

test('a loop that finds an item by its key in an outside list asks for a map', () =>
  expect(
    searches([
      'names.map((name) => grapes.find((grape) => grape.id === name));',
      'for (const name of names) { grapes.findIndex(({ id }) => name === id); }',
      'for (let row = 0; row < 9; row += 1) { grapes.findLast((grape) => grape.row === row); }',
    ]),
  ).toStrictEqual([
    'grapes: build a Map by that key before the loop',
    'grapes: build a Map by that key before the loop',
    'grapes: build a Map by that key before the loop',
  ]));

test('a loop that gathers the items of a key asks for groups', () =>
  expect(
    searches([
      'rows.flatMap((row) => grapes.filter((grape) => grape.row === row));',
      'names.map((name) => grapes.find(({ id, row }) => id === name && row > 1));',
      'function shelves(): void { rows.map((row) => { const own = grapes.filter((grape) => grape.row === row); return own.length; }); }',
    ]),
  ).toStrictEqual([
    'grapes: group it with Map.groupBy() before the loop',
    'grapes: group it with Map.groupBy() before the loop',
    'grapes: group it with Map.groupBy() before the loop',
  ]));

test('a loop that only asks whether a key is there asks for a set', () =>
  expect(
    searches([
      'names.filter((name) => grapes.some(({ id }) => id === name));',
      'names.filter((name) => grapes.some(({ id, row }) => id === name && row !== name.length));',
    ]),
  ).toStrictEqual(['grapes: build a Set of those keys before the loop']));

test('a list reached through a call or a field is the same list on each turn', () =>
  expect(
    searches([
      'declare function shop(): { grapes: ReadonlyArray<Grape> };',
      'names.map((name) => shop().grapes.find(({ id }) => id === name));',
    ]),
  ).toStrictEqual(['shop().grapes: build a Map by that key before the loop']));

test('a search outside a loop, or in a list of the turn itself, is left alone', () =>
  expect(
    searches([
      'function grapeOf(name: string): Grape | undefined { return grapes.find(({ id }) => id === name); }',
      'declare const boxes: ReadonlyArray<{ grapes: ReadonlyArray<Grape>; id: string }>;',
      'boxes.map((box) => box.grapes.find(({ id }) => id === box.id));',
      'names.map((name) => (): unknown => grapes.find(({ id }) => id === name));',
      'for (const grape of grapes.filter(({ id }) => id === names[0])) { void grape; }',
    ]),
  ).toStrictEqual([]));

test('a key that stays the same, a key with few values, and another comparison are left alone', () =>
  expect(
    searches([
      "names.map((name) => name + String(grapes.find(({ id }) => id === 'red')));",
      'Object.values(Color).map((color) => grapes.filter((grape) => grape.color === color));',
      'rows.map((row) => grapes.filter((grape) => grape.row > row));',
      'names.map((name) => grapes.find((grape) => { return grape.id === name; }));',
    ]),
  ).toStrictEqual([]));

test('a list that the loop changes and a list written out in the code are left alone', () =>
  expect(
    searches([
      "const baskets = [{ id: 'red' }, { id: 'white' }];",
      'names.map((name) => baskets.find(({ id }) => id === name));',
      'const picked: Grape[] = [];',
      'for (const grape of grapes) { if (!picked.some(({ id }) => id === grape.id)) { picked.push(grape); } }',
      'let left = grapes;',
      'for (const name of names) { left.find(({ id }) => id === name); left = left.slice(1); }',
    ]),
  ).toStrictEqual([]));

test('a test may search a list in a loop', () =>
  expect(
    typedTreeProblems(
      {
        'fruit.test.ts': [
          declarations,
          'names.map((name) => grapes.find(({ id }) => id === name));',
        ]
          .flat()
          .join('\n'),
      },
      listSearchProblems,
    ),
  ).toStrictEqual([]));

test('a key of an outer loop is searched again on each of its turns', () =>
  expect(
    searches([
      'for (const name of names) { for (const row of rows) { if (row > 1) { grapes.find(({ id }) => id === name); } } }',
    ]),
  ).toStrictEqual(['grapes: build a Map by that key before the loop']));

test('a list in a field of a class and a list of a generic type are searched too', () =>
  expect(
    searches([
      'class Shop {',
      '  readonly #grapes: ReadonlyArray<Grape> = [];',
      '  pick(): void { names.map((name) => this.#grapes.find(({ id }) => id === name)); }',
      '}',
      'function pick<T extends ReadonlyArray<Grape>>(box: T): void { names.map((name) => box.find(({ id }) => id === name)); }',
    ]),
  ).toStrictEqual([
    'this.#grapes: build a Map by that key before the loop',
    'box: build a Map by that key before the loop',
  ]));

test('a list that the loop empties or replaces is left alone', () =>
  expect(
    searches([
      'const picked: Grape[] = [];',
      'for (const name of names) { picked.find(({ id }) => id === name); picked.length = 0; }',
      'const shop: { grapes: ReadonlyArray<Grape> } = { grapes };',
      'for (const name of names) { shop.grapes.find(({ id }) => id === name); shop.grapes = []; }',
    ]),
  ).toStrictEqual([]));

test('a written out list is left alone under another name or from another file', () =>
  expect(
    typedTreeProblems(
      {
        'baskets.ts': "export const baskets = [{ id: 'red' }, { id: 'white' }];",
        'fruit.ts': [
          `import { baskets } from '${BASKETS_PATH}';`,
          'declare const names: ReadonlyArray<string>;',
          'const others = baskets;',
          'names.map((name) => baskets.find(({ id }) => id === name));',
          'names.map((name) => others.find(({ id }) => id === name));',
        ].join('\n'),
      },
      listSearchProblems,
    ),
  ).toStrictEqual([]));
