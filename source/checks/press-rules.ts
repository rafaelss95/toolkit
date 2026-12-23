import { parse } from 'postcss';
import { closestRule, startLineNumber } from '#source/checks/css-tree';

const pressPattern = /(?<!:not\():active/u;
const pseudoElementPattern = /::(?:after|before)$/u;
const zeroWeightPrefix = ':where(';

export function pressProblems(filePath: string, style: string): ReadonlyArray<string> {
  const root = parse(style);
  const pressedTargets = new Set<string>();
  root.walkRules((rule) => {
    for (const selector of rule.selectors) {
      if (!pressPattern.test(selector)) {
        continue;
      }
      pressedTargets.add(selector.replace(pressPattern, ''));
    }
  });
  const problems: string[] = [];
  root.walkDecls('cursor', (declaration) => {
    const rule = closestRule(declaration);
    if (declaration.value !== 'pointer' || rule == null) {
      return;
    }
    for (const selector of rule.selectors) {
      const target = selector.replace(pseudoElementPattern, '');
      if (
        pressPattern.test(selector) ||
        target.startsWith(zeroWeightPrefix) ||
        pressedTargets.has(target)
      ) {
        continue;
      }
      problems.push(
        `${filePath}:${String(startLineNumber(declaration))} gives ${target} a pointer cursor without an :active press`,
      );
    }
  });
  return problems;
}
