import { expect, test } from 'vitest';
import { aliasProblems } from '#source/checks/alias-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problemsOf(text: string): ReadonlyArray<string> {
  return aliasProblems(parsedSource('source/sample.ts', text));
}

test('a constant that only renames an import or a module constant fails', () => {
  expect(
    problemsOf(
      "import { DIAGRAM_COUNT } from '#source/numbers';\nconst diagramCount = DIAGRAM_COUNT;",
    ),
  ).toStrictEqual([
    'source/sample.ts:2 renames DIAGRAM_COUNT to diagramCount, use DIAGRAM_COUNT directly',
  ]);
  expect(
    problemsOf(
      'const MARGIN_IN_PIXELS = 8;\nfunction frame(): void {\n  const left = MARGIN_IN_PIXELS;\n}',
    ),
  ).toStrictEqual([
    'source/sample.ts:3 renames MARGIN_IN_PIXELS to left, use MARGIN_IN_PIXELS directly',
  ]);
});

test('a snapshot of a variable that changes stays', () => {
  expect(
    problemsOf(
      'let copyCount = 0;\nfunction share(): void {\n  copyCount += 1;\n  const shownCount = copyCount;\n}',
    ),
  ).toStrictEqual([]);
  expect(
    problemsOf(
      'function move(unitX: number): number {\n  const normalY = unitX;\n  return normalY;\n}',
    ),
  ).toStrictEqual([]);
});
