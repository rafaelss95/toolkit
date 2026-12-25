import { expect, test } from 'vitest';
import { quoteProblems } from '#source/checks/quote-rules';

const LEFT_DOUBLE_QUOTE_CODE_POINT = 8220;
const RIGHT_DOUBLE_QUOTE_CODE_POINT = 8221;
const CURLY_TEXT = [
  'Use o ',
  String.fromCodePoint(LEFT_DOUBLE_QUOTE_CODE_POINT),
  'Salvar',
  String.fromCodePoint(RIGHT_DOUBLE_QUOTE_CODE_POINT),
].join('');

test('code writes straight quotes', () => {
  expect(quoteProblems('source/copy.ts', `export const label = '${CURLY_TEXT}';\n`)).toStrictEqual([
    `source/copy.ts uses a curly quote, write the straight quotes " and '`,
  ]);
  expect(quoteProblems('source/copy.ts', `export const label = '"Salvar"';\n`)).toStrictEqual([]);
  expect(quoteProblems('docs/notes.md', CURLY_TEXT)).toStrictEqual([]);
  expect(quoteProblems('image.png', CURLY_TEXT)).toStrictEqual([]);
});
