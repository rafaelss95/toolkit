import { expect, test } from 'vitest';
import { emptyResultProblems } from '#source/checks/empty-result-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return emptyResultProblems(parsedSource('fruit.ts', lines.join('\n')));
}

test('a function without a result returns null, not an empty string', () => {
  expect(
    problemsOf([
      'function nameOf(text: string): string {',
      "  if (text === 'none') {",
      "    return '';",
      '  }',
      '  return text;',
      '}',
    ]),
  ).toStrictEqual(['fruit.ts:3 returns an empty string for no result, return null']);
});

test('null, a text, and an empty string that is a part of a text are left alone', () => {
  expect(
    problemsOf([
      'const suffix = (count: number) => (count === 1 ? "" : "s");',
      'function nameOf(text: string): string | null {',
      '  return text.length === 0 ? null : text;',
      '}',
      'function stop(): void {',
      '  return;',
      '}',
    ]),
  ).toStrictEqual([]);
});
