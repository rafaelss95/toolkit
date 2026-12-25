import { expect, test } from 'vitest';
import { promiseProblems } from '#source/checks/promise-rules';
import { parsedSource } from '#source/checks/syntax-tree';

test('a promise that nobody waits for ends in catch', () => {
  const text = [
    'load().catch(reportError);',
    'function open(): void {',
    '  client?.close().catch(reportError);',
    '}',
    '',
  ].join('\n');
  expect(problems(text)).toStrictEqual([]);
});

test('a promise that the code waits for sits inside try and catch', () => {
  const text = [
    'const drawing = await load().catch(() => null);',
    'const open = () => load().catch(reportError);',
    'async function read(): Promise<Drawing | null> {',
    '  try {',
    '    return await load();',
    '  } catch (error) {',
    '    reportError(error);',
    '    return null;',
    '  }',
    '}',
    '',
  ].join('\n');
  expect(problems(text)).toStrictEqual([
    'drawings.ts:1 waits for a promise that ends in catch, put the await inside try and catch',
    'drawings.ts:2 waits for a promise that ends in catch, put the await inside try and catch',
  ]);
});

test('a step that follows a promise comes after await', () => {
  const text = ['load()', '  .then(show)', '  .finally(hide);', ''].join('\n');
  expect(problems(text)).toStrictEqual([
    'drawings.ts:3 chains a promise with finally, wait for it with await',
    'drawings.ts:2 chains a promise with then, wait for it with await',
  ]);
});

function problems(text: string): ReadonlyArray<string> {
  return promiseProblems(parsedSource('drawings.ts', text));
}
