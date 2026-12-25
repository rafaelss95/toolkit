import { parse } from 'postcss';
import type { SourceText } from '#source/checks/files';
import { startLineNumber } from '#source/checks/css-tree';
import { styleSources } from '#source/checks/style-sources';

const DEFINITION_NAME = 'custom-media';
const DEFINITION_PATTERN = /@custom-media\b/u;
const LIMIT_PATTERN = /\b(?:max|min)-(?:height|width)(?=\s*:)/gu;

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

export function breakpointNotationProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  parse(style).walkAtRules(DEFINITION_NAME, (definition) => {
    for (const [limit] of definition.params.matchAll(LIMIT_PATTERN)) {
      problems.push(
        `${filePath}:${String(startLineNumber(definition))} limits a breakpoint with ${limit}, compare the size instead, as in (width >= 48rem)`,
      );
    }
  });
  return problems;
}
