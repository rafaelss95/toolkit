import { expect, test } from 'vitest';
import { parsedSource } from '#source/checks/syntax-tree';
import { typePropertyProblems } from '#source/checks/type-property-rules';

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return typePropertyProblems(parsedSource('fruit.ts', lines.join('\n')));
}

test('a property of a type is never readonly', () =>
  expect(
    problemsOf([
      'type Grape = { readonly color: string; size: number };',
      'interface Basket { readonly grapes: ReadonlyArray<Grape> }',
      'type Shelf = Readonly<{ label: string }>;',
    ]),
  ).toStrictEqual([
    'fruit.ts:1 marks color as readonly, leave the word out',
    'fruit.ts:2 marks grapes as readonly, leave the word out',
    'fruit.ts:3 wraps an object type in Readonly, write the object type alone',
  ]));

test('a field of a class, a tuple, and a record by key keep readonly', () =>
  expect(
    problemsOf([
      'class Basket { readonly #size = 1; }',
      'type Pair = readonly [string, string];',
      'type Prices = Readonly<Record<string, number>>;',
    ]),
  ).toStrictEqual([]));
