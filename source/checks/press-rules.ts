import { parse } from 'postcss';
import { closestRule, startLineNumber } from '#source/checks/css-tree';

const PRESS_PATTERN = /(?<!:not\():active/u;
const PSEUDO_ELEMENT_PATTERN = /::(?:after|before)$/u;
const ZERO_WEIGHT_PREFIX = ':where(';

export function pressProblems(filePath: string, style: string): ReadonlyArray<string> {
  const root = parse(style);
  const pressedTargets = new Set<string>();
  root.walkRules((rule) => {
    for (const selector of rule.selectors) {
      if (!PRESS_PATTERN.test(selector)) {
        continue;
      }
      pressedTargets.add(selector.replace(PRESS_PATTERN, ''));
    }
  });
  const problems: string[] = [];
  root.walkDecls('cursor', (declaration) => {
    const rule = closestRule(declaration);
    if (declaration.value !== 'pointer' || rule == null) {
      return;
    }
    for (const selector of rule.selectors) {
      const target = selector.replace(PSEUDO_ELEMENT_PATTERN, '');
      if (
        PRESS_PATTERN.test(selector) ||
        target.startsWith(ZERO_WEIGHT_PREFIX) ||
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
