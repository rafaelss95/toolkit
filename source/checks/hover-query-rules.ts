import { parse } from 'postcss';
import {
  closestRule,
  everyQueryNeeds,
  mediaConditions,
  startLineNumber,
} from '#source/checks/css-tree';

const SPACE_PATTERN = /\s+/gu;
const HOVER_PATTERN = /(?<!:not\()(?<!:not\([^)]*):hover\b/u;
const DESKTOP_PART_PATTERN = /::-webkit-scrollbar/u;
const HOVER_QUERY_PATTERN = /\(\s*hover\s*:/u;

export function hoverQueryProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems = new Map<string, string>();
  parse(style).walkDecls((declaration) => {
    const selector = closestRule(declaration)?.selector ?? '';
    if (
      problems.has(selector) ||
      !HOVER_PATTERN.test(selector) ||
      DESKTOP_PART_PATTERN.test(selector) ||
      mediaConditions(declaration).some((condition) =>
        everyQueryNeeds(condition, HOVER_QUERY_PATTERN),
      )
    ) {
      return;
    }
    problems.set(
      selector,
      `${filePath}:${String(startLineNumber(declaration))} styles ${selector.replaceAll(SPACE_PATTERN, ' ')} outside (hover: hover), so a tap leaves a touch screen in that state`,
    );
  });
  return [...problems.values()];
}
