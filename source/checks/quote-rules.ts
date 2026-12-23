import { isLanguageCheckedFile, isMarkdownFile } from '#source/checks/file-kinds';

const curlyQuotePattern = /[\p{Pf}\p{Pi}]/u;

export function quoteProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isLanguageCheckedFile(filePath) || isMarkdownFile(filePath)) {
    return [];
  }
  return curlyQuotePattern.test(text)
    ? [`${filePath} uses a curly quote, write the straight quotes " and '`]
    : [];
}
