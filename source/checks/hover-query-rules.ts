import { parse } from 'postcss';
import {
  closestRule,
  everyQueryNeeds,
  mediaConditions,
  startLineNumber,
} from '#source/checks/css-tree';

const hoverPattern = /(?<!:not\()(?<!:not\([^)]*):hover\b/u;
const desktopPartPattern = /::-webkit-scrollbar/u;
const hoverQueryPattern = /\(\s*hover\s*:/u;

export function hoverQueryProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems = new Map<string, string>();
  parse(style).walkDecls((declaration) => {
    const selector = closestRule(declaration)?.selector ?? '';
    if (
      problems.has(selector) ||
      !hoverPattern.test(selector) ||
      desktopPartPattern.test(selector) ||
      mediaConditions(declaration).some((condition) =>
        everyQueryNeeds(condition, hoverQueryPattern),
      )
    ) {
      return;
    }
    problems.set(
      selector,
      `${filePath}:${String(startLineNumber(declaration))} styles ${selector.replaceAll(/\s+/gu, ' ')} outside (hover: hover), so a tap leaves a touch screen in that state`,
    );
  });
  return [...problems.values()];
}
