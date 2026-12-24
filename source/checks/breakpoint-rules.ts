import type { SourceText } from '#source/checks/files';
import { styleSources } from '#source/checks/style-sources';

const DEFINITION_PATTERN = /@custom-media\b/u;

export function breakpointFileProblems(
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const filePaths: string[] = [];
  for (const { filePath, text } of styleSources(sourceTexts)) {
    if (!DEFINITION_PATTERN.test(text)) {
      continue;
    }
    filePaths.push(filePath);
  }
  return new Set(filePaths).size > 1
    ? [`${filePaths.join(' and ')} define breakpoints, keep every @custom-media in one style sheet`]
    : [];
}
