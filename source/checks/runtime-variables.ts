import type { SourceText } from '#source/checks/files';
import { isAstroFile, isScriptFile } from '#source/checks/file-kinds';

const SET_PROPERTY_PATTERN = /setProperty\(\s*["'`](--[a-z0-9-]+)/giu;

export function runtimeVariables(sourceTexts: ReadonlyArray<SourceText>): ReadonlySet<string> {
  const names = new Set<string>();
  for (const { filePath, text } of sourceTexts) {
    if (!isAstroFile(filePath) && !isScriptFile(filePath)) {
      continue;
    }
    for (const [, name = ''] of text.matchAll(SET_PROPERTY_PATTERN)) {
      names.add(name.toLowerCase());
    }
  }
  return names;
}
