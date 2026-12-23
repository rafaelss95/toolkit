import type { SourceText } from '#source/checks/files';
import { isAstroFile, relativePath } from '#source/checks/file-kinds';

export const maximumFileLineCount = 400;

export function componentLengthProblems(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { filePath, text } of sourceTexts) {
    const lineCount = countedLines(text);
    if (!isAstroFile(filePath) || lineCount <= maximumFileLineCount) {
      continue;
    }
    problems.push(
      `${relativePath(root, filePath)} has ${String(lineCount)} lines, more than ${String(maximumFileLineCount)}`,
    );
  }
  return problems;
}

function countedLines(text: string): number {
  const lines = text.split('\n');
  return text.endsWith('\n') ? lines.length - 1 : lines.length;
}
