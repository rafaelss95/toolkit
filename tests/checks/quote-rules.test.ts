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

function problemsOf(filePath: string, text: string, isEncrypted = false): ReadonlyArray<string> {
  return quoteProblems({ filePath, text }, isEncrypted);
}

test('every text file writes straight quotes', () => {
  expect(problemsOf('source/copy.ts', `\nexport const label = '${CURLY_TEXT}';\n`)).toStrictEqual([
    `source/copy.ts:2 uses a curly quote, write the straight quotes " and '`,
  ]);
  expect(problemsOf('source/copy.ts', `export const label = '"Salvar"';\n`)).toStrictEqual([]);
  expect(problemsOf('docs/notes.md', CURLY_TEXT)).toHaveLength(1);
  expect(problemsOf('data/harvest.json', CURLY_TEXT)).toHaveLength(1);
  expect(problemsOf('image.png', `\0${CURLY_TEXT}`)).toStrictEqual([]);
});

test('an encrypted file keeps the quotes of its content, unless it is code', () => {
  expect(problemsOf('data/letter.txt', CURLY_TEXT, true)).toStrictEqual([]);
  expect(problemsOf('source/secret-copy.ts', CURLY_TEXT, true)).toHaveLength(1);
});
