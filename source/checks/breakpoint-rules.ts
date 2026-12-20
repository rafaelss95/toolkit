import type { SourceText } from '#source/checks/files';
import { styleSources } from '#source/checks/style-sources';

const definitionPattern = /@custom-media\b/u;
const rawWidthMediaPattern = /@media\b[^{;]*(?:\((?:max|min)-width\s*:|\bwidth\s*[<>]=?)/iu;

export function breakpointProblems(filePath: string, style: string): ReadonlyArray<string> {
  if (!rawWidthMediaPattern.test(style)) {
    return [];
  }
  return [`${filePath} uses a raw width media query instead of a named @custom-media breakpoint`];
}

export function breakpointFileProblems(
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const filePaths: string[] = [];
  for (const { filePath, text } of styleSources(sourceTexts)) {
    if (!definitionPattern.test(text)) {
      continue;
    }
    filePaths.push(filePath);
  }
  return new Set(filePaths).size > 1
    ? [`${filePaths.join(' and ')} define breakpoints, keep every @custom-media in one style sheet`]
    : [];
}
