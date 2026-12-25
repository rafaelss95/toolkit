import { expect, test } from 'vitest';
import { lineEndingProblems } from '#source/checks/line-ending-rules';

test('text files use lf and end with a newline', () => {
  expect(lineEndingProblems('a.ts', 'const a = 1;\n')).toStrictEqual([]);
  expect(lineEndingProblems('a.ts', 'const a = 1;\r\nconst b = 2;')).toStrictEqual([
    'a.ts must use lf line endings',
    'a.ts must end with a newline',
  ]);
  expect(lineEndingProblems('a.ts', '')).toStrictEqual([]);
  expect(lineEndingProblems('a.png', 'binary')).toStrictEqual([]);
});
