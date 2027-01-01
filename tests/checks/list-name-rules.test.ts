import { expect, test } from 'vitest';
import { listNameProblems } from '#source/checks/list-name-rules';
import { typedTreeProblems } from '#tests/typed-tree';

const PROBLEM_PATTERN = /^fruit\.ts:\d+ names the list (?<name>\w+) in the singular$/u;

function singularNames(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return typedTreeProblems({ 'fruit.ts': lines.join('\n') }, listNameProblems).map((problem) =>
    problem.replace(PROBLEM_PATTERN, '$<name>'),
  );
}

test('a list of named items has a plural name', () =>
  expect(
    singularNames([
      "const grape = ['red', 'white'] as const;",
      "const FRUIT_GLASS = ['tall', 'short'] satisfies ReadonlyArray<string>;",
      "const basket = [{ name: 'red' }, { name: 'white' }];",
      "const pageHeading = ['red', 'white'];",
      "const shelfStatus = ['full'];",
    ]),
  ).toStrictEqual(['grape', 'FRUIT_GLASS', 'basket', 'pageHeading', 'shelfStatus']));

test('a list is known by its type, wherever the code names it', () =>
  expect(
    singularNames([
      'type Shelf = { help: ReadonlyArray<string>; jar?: string[]; label: string };',
      'class Shop { fruit: string[] = []; }',
      "const word = 'red white'.split(' ');",
      'function fill(grape: string[] | null): void {}',
      'const [slice = []] = [[1]];',
      'declare const shelf: Shelf;',
      'const { help: advice, jar } = shelf;',
      'const firstLine: number[] = [1];',
    ]),
  ).toStrictEqual(['help', 'jar', 'fruit', 'word', 'grape', 'slice', 'advice', 'firstLine']));

test('a plural, a collective word, and a describing word are left alone', () =>
  expect(
    singularNames([
      "const grapes = ['red', 'white'] as const;",
      "const harvestOrder = ['red', 'white'] as const;",
      "const grandchildren = ['red', 'white'];",
      "const allowed = ['red', 'white'];",
      "const gapsInPixels = ['2px', '4px'];",
      "const jarsOfShelf = ['red', 'white'];",
      "const ofShelf = ['red', 'white'];",
      "const shown = ['red', 'white'];",
      "const unknown = ['red', 'white'];",
      "const pageURLs = ['red', 'white'];",
      "const grapes2 = ['red', 'white'];",
      'const positionsX = [1].map((value) => value + 1);',
    ]),
  ).toStrictEqual([]));

test('the two lists a comparator takes keep the names the comparator check asks for', () =>
  expect(
    singularNames(["[['red'], ['white']].toSorted((one, other) => one.length - other.length);"]),
  ).toStrictEqual([]));

test('a point, a text, and a name that another type chose are left alone', () =>
  expect(
    singularNames([
      'const left = 1;',
      'const top = 2;',
      'const center = [10, 20];',
      'const corner = [left, top + 1];',
      'class Shelf { center = [10, 20]; }',
      'function place(origin = [0, 0]): void {}',
      "const label = ['red', 'white'].join(' ');",
      "const match = /red/u.exec('red');",
      "const options = { include: ['red', 'white'] };",
      'const { include } = options;',
      'let basket;',
    ]),
  ).toStrictEqual([]));
