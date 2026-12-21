import { expect, test } from 'vitest';
import { errorProblems } from '#source/checks/error-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problemsOf(filePath: string, lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return errorProblems(filePath, parsedSource(filePath, lines.join('\n')));
}

test('a failure throws a subclass of Error, never Error itself', () => {
  expect(
    problemsOf('fruit.ts', [
      "throw new Error('The basket is empty.');",
      'const failure = Error(`The basket is empty.`);',
      'throw new EmptyBasketError();',
    ]),
  ).toEqual([
    'fruit.ts:1 creates Error itself, throw a subclass of Error named for the failure',
    'fruit.ts:2 creates Error itself, throw a subclass of Error named for the failure',
  ]);
});

test('a class named after an error extends Error, and a class that extends Error ends in Error', () => {
  expect(
    problemsOf('fruit.ts', [
      'class EmptyBasketError {}',
      'class RottenFruitError extends Fruit {}',
      'class EmptyBasket extends Error {}',
      'class TornBagError extends BasketError {}',
      'const Recording = class extends Error {};',
    ]),
  ).toEqual([
    'fruit.ts:1 names the class EmptyBasketError after an error, so it extends Error',
    'fruit.ts:2 names the class RottenFruitError after an error, so it extends Error',
    'fruit.ts:3 extends Error with EmptyBasket, end the name of the class with Error',
  ]);
});

test('an error message starts with a capital letter and ends with a period', () => {
  expect(
    problemsOf('fruit.ts', [
      'class EmptyBasketError extends Error {',
      '  constructor(name: string) {',
      `    super(\`the basket \${name} is empty\`);`,
      '  }',
      '}',
      'class RottenFruitError extends Error {',
      '  constructor(name: string) {',
      `    super(\`The fruit \${name} is rotten.\`);`,
      '  }',
      '}',
      "throw new TypeError('The bag tore');",
      `throw new RangeError(\`\${name} tore.\`);`,
      'throw new TypeError(message);',
      "throw new AggregateError(['a failure'], 'the batch failed');",
      "throw new TornBagError('bag');",
    ]),
  ).toEqual([
    'fruit.ts:3 starts an error message without a capital letter, start it with one',
    'fruit.ts:3 ends an error message without a period, end it with one',
    'fruit.ts:11 ends an error message without a period, end it with one',
    'fruit.ts:12 starts an error message without a capital letter, start it with one',
    'fruit.ts:14 starts an error message without a capital letter, start it with one',
    'fruit.ts:14 ends an error message without a period, end it with one',
  ]);
});

test('a test expects a thrown error by its class', () => {
  expect(
    problemsOf('tests/fruit.test.ts', [
      "expect(() => pick()).toThrow('empty');",
      'expect(() => pick()).toThrow(/empty/u);',
      'expect(() => pick()).toThrow();',
      'expect(() => pick()).toThrowError(EmptyBasketError);',
      'expect(() => pick()).toThrow(EmptyBasketError);',
      'expect(() => pick()).toThrow(errors.EmptyBasketError);',
      'expect(() => pick()).not.toThrow();',
      "await expect(picking).rejects.toThrow('empty');",
    ]),
  ).toEqual([
    'tests/fruit.test.ts:1 expects a thrown error by its message, pass its class to toThrow',
    'tests/fruit.test.ts:2 expects a thrown error by its message, pass its class to toThrow',
    'tests/fruit.test.ts:3 expects a thrown error by its message, pass its class to toThrow',
    'tests/fruit.test.ts:4 uses toThrowError, use toThrow with the error class',
    'tests/fruit.test.ts:8 expects a thrown error by its message, pass its class to toThrow',
  ]);
  expect(problemsOf('source/fruit.ts', ["expect(() => pick()).toThrow('empty');"])).toEqual([]);
});
