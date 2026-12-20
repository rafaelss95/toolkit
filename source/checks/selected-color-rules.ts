import { parse } from 'postcss';
import { closestRule, mediaConditions, startLineNumber } from '#source/checks/css-tree';

const colorProperties = new Set<string>(['background', 'background-color']);
const HOVER_PATTERN = /:hover\b/gu;
const NEGATION_PATTERN = /:not\((?:[^()]|\([^()]*\))*\)/gu;
const SELECTED_PATTERN =
  /\[(?:aria-(?:checked|current|pressed|selected)|data-(?:active|current|selected))(?:=[^\]]*)?\]|:checked\b|\.(?:is-)?(?:active|current|selected)\b/gu;

export function selectedColorProblems(filePath: string, style: string): ReadonlyArray<string> {
  const hoverColors = new Map<string, StateColor>();
  const selectedColors = new Map<string, StateColor>();
  parse(style).walkDecls((declaration) => {
    if (!colorProperties.has(declaration.prop)) {
      return;
    }
    for (const selector of closestRule(declaration)?.selectors ?? []) {
      const plain = selector.replaceAll(NEGATION_PATTERN, '');
      const isHover = HOVER_PATTERN.test(plain);
      HOVER_PATTERN.lastIndex = 0;
      const isSelected = SELECTED_PATTERN.test(plain);
      SELECTED_PATTERN.lastIndex = 0;
      if (isHover === isSelected) {
        continue;
      }
      const base = plain.replaceAll(HOVER_PATTERN, '').replaceAll(SELECTED_PATTERN, '').trim();
      const colors = isHover ? hoverColors : selectedColors;
      colors.set(`${base} ${themeOf(mediaConditions(declaration))}`, {
        base,
        lineNumber: startLineNumber(declaration),
        value: declaration.value.trim(),
      });
    }
  });
  const problems: string[] = [];
  for (const [key, { base, lineNumber, value }] of selectedColors) {
    if (hoverColors.get(key)?.value !== value) {
      continue;
    }
    problems.push(
      `${filePath}:${String(lineNumber)} paints ${base} with ${value} both on hover and when it is selected, use two colors`,
    );
  }
  return problems;
}

function themeOf(conditions: ReadonlyArray<string>): string {
  return conditions.filter((condition) => condition.includes('prefers-color-scheme')).join(' ');
}

type StateColor = { base: string; lineNumber: number; value: string };
