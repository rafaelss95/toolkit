import { isLanguageCheckedFile, isMarkdownFile } from '#source/checks/file-kinds';

const REFERENCE_PATTERN = /\b(?:D|FR|NFR)-\d+\b|§\d/u;

export function referenceProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isLanguageCheckedFile(filePath) || isMarkdownFile(filePath)) {
    return [];
  }
  const lineIndex = text.split('\n').findIndex((line) => REFERENCE_PATTERN.test(line));
  if (lineIndex === -1) {
    return [];
  }
  return [
    `${filePath}:${String(lineIndex + 1)} names a decision or requirement, keep those references in the docs`,
  ];
}
