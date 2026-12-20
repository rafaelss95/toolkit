import type { SourceText } from '#source/checks/files';
import { styleSections } from '#source/checks/astro-sections';
import { isAstroFile, isCssFile } from '#source/checks/file-kinds';

export function styleSources(sourceTexts: ReadonlyArray<SourceText>): ReadonlyArray<SourceText> {
  return sourceTexts.flatMap(({ filePath, text }) => {
    if (isCssFile(filePath)) {
      return [{ filePath, text }];
    }
    if (isAstroFile(filePath)) {
      return styleSections(text).map((section) => ({ filePath, text: section }));
    }
    return [];
  });
}
