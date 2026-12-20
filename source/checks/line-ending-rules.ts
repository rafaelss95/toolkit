import { isLineEndingCheckedFile } from '#source/checks/file-kinds';

export function lineEndingProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isLineEndingCheckedFile(filePath) || text.length === 0) {
    return [];
  }
  const problems: string[] = [];
  if (text.includes('\r\n')) {
    problems.push(`${filePath} must use lf line endings`);
  }
  if (!text.endsWith('\n')) {
    problems.push(`${filePath} must end with a newline`);
  }
  return problems;
}
