import { expect, test } from 'vitest';
import { quoteProblems } from '#source/checks/quote-rules';

const leftDoubleQuoteCodePoint = 8220;
const rightDoubleQuoteCodePoint = 8221;
const curlyText = [
  'Use o ',
  String.fromCodePoint(leftDoubleQuoteCodePoint),
  'Salvar',
  String.fromCodePoint(rightDoubleQuoteCodePoint),
].join('');

test('code writes straight quotes', () => {
  expect(quoteProblems('source/copy.ts', `export const label = '${curlyText}';\n`)).toEqual([
    `source/copy.ts uses a curly quote, write the straight quotes " and '`,
  ]);
  expect(quoteProblems('source/copy.ts', `export const label = '"Salvar"';\n`)).toEqual([]);
  expect(quoteProblems('docs/notes.md', curlyText)).toEqual([]);
  expect(quoteProblems('image.png', curlyText)).toEqual([]);
});
