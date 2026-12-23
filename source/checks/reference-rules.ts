import { isLanguageCheckedFile, isMarkdownFile } from '#source/checks/file-kinds';

const referencePattern = /\b(?:D|FR|NFR)-\d+\b|§\d/u;

export function referenceProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isLanguageCheckedFile(filePath) || isMarkdownFile(filePath)) {
    return [];
  }
  const lineIndex = text.split('\n').findIndex((line) => referencePattern.test(line));
  if (lineIndex === -1) {
    return [];
  }
  return [
    `${filePath}:${String(lineIndex + 1)} names a decision or requirement, keep those references in the docs`,
  ];
}
