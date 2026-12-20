import { isLanguageCheckedFile, isMarkdownFile } from '#source/checks/file-kinds';

const CURLY_QUOTE_PATTERN = /[\p{Pf}\p{Pi}]/u;

export function quoteProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isLanguageCheckedFile(filePath) || isMarkdownFile(filePath)) {
    return [];
  }
  return CURLY_QUOTE_PATTERN.test(text)
    ? [`${filePath} uses a curly quote, write the straight quotes " and '`]
    : [];
}
