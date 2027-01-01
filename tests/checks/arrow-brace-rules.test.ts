import { expect, test } from 'vitest';
import { arrowBraceProblems } from '#source/checks/arrow-brace-rules';
import { typedTreeProblems } from '#tests/typed-tree';

const declarationLines = [
  'declare const fruits: string[];',
  'declare const shelf: { open?: () => void };',
  'declare function close(): void;',
  'declare function confirm(onYes: () => void): void;',
  'declare function fail(): never;',
  'declare function save(): Promise<void>;',
];

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return typedTreeProblems(
    { 'shop.ts': [declarationLines, lines, ''].flat().join('\n') },
    arrowBraceProblems,
  );
}

test('an arrow function whose only statement is a call that returns nothing has no braces', () => {
  const firstLineNumber = declarationLines.length + 1;
  const lines = [
    'confirm(() => { confirm(() => close()); });',
    'confirm(() => { shelf.open?.(); });',
    'const stop = (): void => { fail(); };',
  ];
  expect(problemsOf(lines)).toStrictEqual(
    lines.map(
      (_line, index) =>
        `shop.ts:${String(firstLineNumber + index)} wraps the only call of an arrow function in braces, write the call right after =>`,
    ),
  );
});

test('each of two nested arrow functions counts', () => {
  const line = 'confirm(() => { confirm(() => { close(); }); });';
  const [outer, inner, ...others] = problemsOf([line]);
  expect(inner).toBe(outer);
  expect(others).toStrictEqual([]);
});

test('braces stay where the value would leak or the body is more than one call', () =>
  expect(
    problemsOf([
      'confirm(() => close());',
      "confirm(() => { fruits.push('grape'); });",
      'confirm(() => { close(); close(); });',
      'confirm(() => {});',
      'confirm(() => { if (fruits.length > 0) { close(); } });',
      'let count = 0;',
      'confirm(() => { count += 1; });',
      'const store = async (): Promise<void> => { await save(); };',
      'confirm(function open() { close(); });',
    ]),
  ).toStrictEqual([]));

test('a promise executor and a setter keep their braces, since neither may return', () =>
  expect(
    problemsOf([
      'const later = new Promise<void>((resolve) => { resolve(); });',
      'const wrapped = new Promise<void>(((resolve) => { resolve(); }) as (resolve: () => void) => void);',
      "Object.defineProperty(shelf, 'label', { set: () => { close(); } });",
      "Object.defineProperty(shelf, 'label', { set: (() => { close(); }) satisfies () => void });",
    ]),
  ).toStrictEqual([]));

test('braces stay where the function has to return undefined', () =>
  expect(
    problemsOf([
      'declare function ask(onYes: () => undefined): void;',
      'ask(() => { close(); });',
      'const stop = (): undefined => { close(); };',
    ]),
  ).toStrictEqual([]));

test('a callback that may return anything has no braces', () =>
  expect(
    problemsOf([
      'declare function run<T>(task: () => T): T;',
      'declare function check(task: () => unknown): void;',
      'run(() => { close(); });',
      'check(() => { close(); });',
    ]),
  ).toHaveLength(['run', 'check'].length));
