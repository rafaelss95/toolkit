import { isLanguageCheckedFile, isMarkdownFile, normalizedPath } from '#source/checks/file-kinds';

const preferredWords = new Map<string, string>([
  ['aparelho', 'dispositivo'],
  ['aparelhos', 'dispositivos'],
]);
const WORD_PATTERN = /[a-zà-ÿ]+/gu;

export function vocabularyProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (
    !isLanguageCheckedFile(filePath) ||
    isMarkdownFile(filePath) ||
    normalizedPath(filePath).endsWith('source/checks/vocabulary-rules.ts')
  ) {
    return [];
  }
  const problems: string[] = [];
  const found = new Set<string>();
  for (const [word] of text.toLowerCase().matchAll(WORD_PATTERN)) {
    const preferred = preferredWords.get(word);
    if (preferred == null || found.has(word)) {
      continue;
    }
    found.add(word);
    problems.push(`${filePath} says ${word}, write ${preferred}`);
  }
  return problems;
}
