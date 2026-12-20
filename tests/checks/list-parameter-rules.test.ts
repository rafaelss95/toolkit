import { expect, test } from 'vitest';
import { listParameterProblems } from '#source/checks/list-parameter-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return listParameterProblems('fruit.ts', parsedSource('fruit.ts', lines.join('\n')));
}

test('a list that a function only reads is a ReadonlyArray', () => {
  expect(
    problemsOf([
      'function first(names: string[]): string | null {',
      '  return names.at(0) ?? null;',
      '}',
      'class Basket {',
      '  public count(weights: Array<number>): number {',
      '    return weights.length;',
      '  }',
      '}',
      'const last = (...names: string[]) => names.at(-1);',
    ]),
  ).toEqual([
    'fruit.ts takes the list names as string[], use ReadonlyArray',
    'fruit.ts takes the list weights as Array<number>, use ReadonlyArray',
    'fruit.ts takes the list names as string[], use ReadonlyArray',
  ]);
});

test('a list that the function changes or hands over stays as it is', () => {
  expect(
    problemsOf([
      'function add(names: string[]): void {',
      "  names.push('grape');",
      '}',
      'function replace(names: string[]): void {',
      "  names[0] = 'grape';",
      '}',
      'function clear(names: string[]): void {',
      '  names.length = 0;',
      '}',
      'function hand(names: string[]): void {',
      '  add(names);',
      '}',
      'function read(names: ReadonlyArray<string>, count: number): number {',
      '  return names.length + count;',
      '}',
      'type Reader = (names: string[]) => void;',
    ]),
  ).toEqual([]);
});
