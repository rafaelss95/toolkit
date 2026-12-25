import { expect, test } from 'vitest';
import { functionStyleProblems } from '#source/checks/function-style-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problems(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return functionStyleProblems(parsedSource('menu.ts', `${lines.join('\n')}\n`));
}

test('a top level function kept in a const is found', () => {
  expect(
    problems([
      'const close = (): void => {};',
      'export const total = function () { return 1; };',
      'const compare = ((one, other) => one - other) satisfies Comparator;',
    ]),
  ).toStrictEqual([
    'menu.ts keeps the top level function close in a const, write it with function',
    'menu.ts keeps the top level function total in a const, write it with function',
    'menu.ts keeps the top level function compare in a const, write it with function',
  ]);
});

test('a function written with function inside another one is found', () => {
  expect(
    problems([
      'function open(): void {',
      '  function close(): void {}',
      '  button.addEventListener("click", () => { function leave(): void {} leave(); });',
      '}',
    ]),
  ).toStrictEqual([
    'menu.ts writes the inner function close with function, keep an arrow function in a const',
    'menu.ts writes the inner function leave with function, keep an arrow function in a const',
  ]);
});

test('a top level function, an inner arrow function, and a value pass', () => {
  expect(
    problems([
      "const lengths = ['simple', 'detailed'].map((level) => level.length);",
      'const { log } = console;',
      'function open(): void {',
      '  const close = (): void => {};',
      '  close();',
      '}',
      'for (const button of buttons) {',
      '  const press = (): void => button.click();',
      '  press();',
      '}',
    ]),
  ).toStrictEqual([]);
});

test('a name that Astro asks for stays in a const', () => {
  expect(
    problems([
      'export const GET = () => new Response();',
      'export const onRequest = (context, next) => next();',
    ]),
  ).toStrictEqual([]);
});

test('an inner function that an arrow function cannot replace passes', () => {
  expect(
    problems([
      'function outer(): void {',
      '  function* numbers() { yield 1; }',
      '  function owner() { return this; }',
      '  function count() { return arguments.length; }',
      '  function press(this: HTMLElement): void {}',
      '  function delayed() { return () => this; }',
      '  function parent() { return class extends this.base {}; }',
      '  function named() { return class { [this.key]() {} }; }',
      '  function keyed() { return { [arguments[0]]() {} }; }',
      '  function marked() { return class { @this.mark size = 1; }; }',
      '  function assertText(value: unknown): asserts value is string {}',
      '  function size(value: string): number;',
      '  function size(value: unknown): number { return String(value).length; }',
      '}',
    ]),
  ).toStrictEqual([]);
});

test('a function whose nested parts read their own context is found', () => {
  expect(
    problems([
      'function outer(): void {',
      '  function owner() { return { read() { return this; } }; }',
      '  function field() { return class { size = this.width; }; }',
      '  function parts() { return call.arguments; }',
      '}',
    ]),
  ).toStrictEqual([
    'menu.ts writes the inner function owner with function, keep an arrow function in a const',
    'menu.ts writes the inner function field with function, keep an arrow function in a const',
    'menu.ts writes the inner function parts with function, keep an arrow function in a const',
  ]);
});
