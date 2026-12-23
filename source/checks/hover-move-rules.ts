import type { Declaration } from 'postcss';
import { parse } from 'postcss';
import { closestRule, startLineNumber } from '#source/checks/css-tree';
import { isAstroFile } from '#source/checks/file-kinds';

const COMBINATOR_PATTERN = /\s+|>|\+|~/u;
const HOVERED_PATTERN = /(?<!:not\():hover\b/u;
const HOVER_DESCENDANT_PATTERN = /:hover\s+(.+)$/u;
const moveProperties = new Set<string>(['rotate', 'scale', 'transform', 'translate']);
const STILL_VALUE = 'none';

export function componentHoverProblems(filePath: string, style: string): ReadonlyArray<string> {
  if (!isAstroFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  parse(style).walkDecls((declaration) => {
    if (!isMove(declaration) || !isHovered(declaration)) {
      return;
    }
    problems.push(
      `${filePath}:${String(startLineNumber(declaration))} writes its own hover movement with ${declaration.prop}, use a shared class of src/styles`,
    );
  });
  return problems;
}

export function hoverMoveProblems(filePath: string, style: string): ReadonlyArray<string> {
  const root = parse(style);
  const passThroughSelectors = new Set<string>();
  root.walkDecls('pointer-events', (declaration) => {
    if (declaration.value.trim() !== STILL_VALUE) {
      return;
    }
    for (const selector of closestRule(declaration)?.selectors ?? []) {
      passThroughSelectors.add(selector.trim());
    }
  });
  const problems: string[] = [];
  root.walkDecls((declaration) => {
    if (!isMove(declaration)) {
      return;
    }
    for (const selector of closestRule(declaration)?.selectors ?? []) {
      const [, inside = ''] = HOVER_DESCENDANT_PATTERN.exec(selector) ?? [];
      const target = inside.split(COMBINATOR_PATTERN).at(-1) ?? '';
      if (target.length === 0 || passThroughSelectors.has(target)) {
        continue;
      }
      problems.push(
        `${filePath}:${String(startLineNumber(declaration))} moves ${target} on hover without pointer-events: none, so it can cover the link of its row or card`,
      );
    }
  });
  return problems;
}

function isHovered(declaration: Declaration): boolean {
  let rule = closestRule(declaration);
  while (rule != null) {
    if (HOVERED_PATTERN.test(rule.selector)) {
      return true;
    }
    rule = closestRule(rule);
  }
  return false;
}

function isMove({ prop, value }: Declaration): boolean {
  return moveProperties.has(prop) && value.trim() !== STILL_VALUE;
}
