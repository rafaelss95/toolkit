import { expect, test } from 'vitest';
import { dashProblems, EM_DASH } from '#source/checks/dash-rules';

const DASHED_TEXT = `grapes\nripe ${EM_DASH} pick them\n`;

test('a text file has no em dash, whatever its extension', () => {
  expect(dashProblems({ filePath: 'data/harvest.txt', text: DASHED_TEXT }, false)).toStrictEqual([
    'data/harvest.txt:2 uses an em dash, write two sentences or a comma',
  ]);
  expect(dashProblems({ filePath: 'source/copy.ts', text: 'ripe - now' }, false)).toStrictEqual([]);
});

test('a binary or an encrypted file is left alone, and Markdown has its own rule', () => {
  expect(dashProblems({ filePath: 'grapes.webp', text: `\0${DASHED_TEXT}` }, false)).toStrictEqual(
    [],
  );
  expect(dashProblems({ filePath: 'a.woff2', text: `\uFFFD${DASHED_TEXT}` }, false)).toStrictEqual(
    [],
  );
  expect(dashProblems({ filePath: 'data/letter.txt', text: DASHED_TEXT }, true)).toStrictEqual([]);
  expect(dashProblems({ filePath: 'docs/harvest.md', text: DASHED_TEXT }, false)).toStrictEqual([]);
});
