import { expect, test } from 'vitest';
import { withoutCodeBlocks } from '#source/checks/markdown-code';

function shownLines(text: string): ReadonlyArray<string> {
  return withoutCodeBlocks(text)
    .split('\n')
    .filter((line) => line.trim().length > 0);
}

test('a block of code leaves blank lines of the same length', () => {
  const text = 'vine\n```sh\n\u{1F347} grape\n```\nsoil\n';
  const blank = withoutCodeBlocks(text);
  expect(blank).toHaveLength(text.length);
  expect(blank.split('\n')).toHaveLength(text.split('\n').length);
  expect(shownLines(text)).toStrictEqual(['vine', 'soil']);
});

test('every kind of fence hides its code', () => {
  expect(shownLines('vine\n~~~\ngrape\n~~~\nsoil\n')).toStrictEqual(['vine', 'soil']);
  expect(shownLines('- vine\n\n  ```sh\n  grape\n  ```\n\n- soil\n')).toStrictEqual([
    '- vine',
    '- soil',
  ]);
  expect(shownLines('vine\n````sh\n```\ngrape\n```\nleaf\n````\nsoil\n')).toStrictEqual([
    'vine',
    'soil',
  ]);
});

test('a fence with another indentation neither ends a block nor starts one', () => {
  expect(shownLines('vine\n```sh\n    ```\ngrape\n```\nsoil\n')).toStrictEqual(['vine', 'soil']);
  expect(shownLines('vine\n\n    ```\n\n# Soil\n\n```sh\ngrape\n```\n')).toStrictEqual([
    'vine',
    '    ```',
    '# Soil',
  ]);
});

test('code inside a line stays', () => {
  expect(shownLines('The `vine` and ```grape```.\n')).toStrictEqual([
    'The `vine` and ```grape```.',
  ]);
});
