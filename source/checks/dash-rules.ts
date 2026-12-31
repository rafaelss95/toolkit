import type { SourceText } from '#source/checks/files';
import { isBinaryText, isMarkdownFile } from '#source/checks/file-kinds';

const EM_DASH_CODE_POINT = 0x20_14;
export const EM_DASH = String.fromCodePoint(EM_DASH_CODE_POINT);

export function dashProblems(
  { filePath, text }: SourceText,
  isEncrypted: boolean,
): ReadonlyArray<string> {
  if (isEncrypted || isMarkdownFile(filePath) || isBinaryText(text)) {
    return [];
  }
  return text
    .split('\n')
    .flatMap((line, index) =>
      line.includes(EM_DASH)
        ? [`${filePath}:${String(index + 1)} uses an em dash, write two sentences or a comma`]
        : [],
    );
}
