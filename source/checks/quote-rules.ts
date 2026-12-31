import type { SourceText } from '#source/checks/files';
import { isBinaryText, isLanguageCheckedFile, isMarkdownFile } from '#source/checks/file-kinds';

const CURLY_QUOTE_PATTERN = /[\p{Pf}\p{Pi}\u201A\u201E]/u;

export function quoteProblems(
  { filePath, text }: SourceText,
  isEncrypted: boolean,
): ReadonlyArray<string> {
  const isCode = isLanguageCheckedFile(filePath) && !isMarkdownFile(filePath);
  if ((isEncrypted && !isCode) || isBinaryText(text)) {
    return [];
  }
  return text
    .split('\n')
    .flatMap((line, index) =>
      CURLY_QUOTE_PATTERN.test(line)
        ? [`${filePath}:${String(index + 1)} uses a curly quote, write the straight quotes " and '`]
        : [],
    );
}
