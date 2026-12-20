import {
  hasUnclosedFrontmatter,
  templateText,
  withoutEmbeddedBlocks,
} from '#source/checks/astro-sections';
import { isAstroFile } from '#source/checks/file-kinds';

const MINIMUM_ENUM_COMPARISON_COUNT = 2;
const BOOLEAN_OPERAND_PATTERN = /^!|^(?:[\w$]+\.)*(?:can|has|is|should)[A-Z\d]\w*$|[!=]==?|[<>]=?/u;
const CONDITION_PATTERN = /\{\s*([^{}]*?)\s*&&\s*[(<]/gu;
const ENUM_COMPARISON_PATTERN = /([\w$.]+)\s*===\s*[A-Z]\w*\.[A-Z][A-Z\d_]*/gu;

export function renderProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isAstroFile(filePath) || hasUnclosedFrontmatter(text)) {
    return [];
  }
  const markup = withoutEmbeddedBlocks(templateText(text) ?? '');
  return [leakedRenderProblems(filePath, markup), enumChainProblems(filePath, markup)].flat();
}

function enumChainProblems(filePath: string, markup: string): ReadonlyArray<string> {
  const comparisonCounts = new Map<string, number>();
  for (const [, value = ''] of markup.matchAll(ENUM_COMPARISON_PATTERN)) {
    comparisonCounts.set(value, (comparisonCounts.get(value) ?? 0) + 1);
  }
  const problems: string[] = [];
  for (const [value, count] of comparisonCounts) {
    if (count < MINIMUM_ENUM_COMPARISON_COUNT) {
      continue;
    }
    problems.push(
      `${filePath} compares ${value} with an enum ${String(count)} times in markup, choose with a switch`,
    );
  }
  return problems;
}

function leakedRenderProblems(filePath: string, markup: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const [, condition = ''] of markup.matchAll(CONDITION_PATTERN)) {
    for (const operand of condition.split('&&')) {
      const trimmedOperand = operand.trim();
      if (BOOLEAN_OPERAND_PATTERN.test(trimmedOperand)) {
        continue;
      }
      problems.push(
        `${filePath} renders {${trimmedOperand} && ...}, which shows a 0 on the page, compare it as in ${trimmedOperand} != null`,
      );
    }
  }
  return problems;
}
