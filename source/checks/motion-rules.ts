import type { Declaration } from 'postcss';
import { list, parse } from 'postcss';
import { splitTopLevel } from '#source/checks/css-text';
import {
  closestRule,
  keyframesName,
  mediaConditions,
  startLineNumber,
} from '#source/checks/css-tree';

const FADE_PREFIX = 'fade-';
const motionProperties = new Set<string>([
  'animation',
  'animation-name',
  'transition',
  'transition-property',
]);
const negationPattern = /\bnot\b/iu;
const alternativeQueryPattern = /\b(?:not|or)\b/iu;
const movementAllowedPattern = /\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/iu;
const reducedMotionPattern = /\(\s*prefers-reduced-motion\s*(?::\s*reduce\s*)?\)/iu;
const stillTransitionProperties = new Set<string>([
  'background-color',
  'border-color',
  'box-shadow',
  'color',
  'fill',
  'opacity',
  'outline-color',
  'stroke',
  'text-decoration-color',
]);
const STILL_VALUE = 'none';
const timingPattern =
  /\(|^(?:[-+]?[\d.]|(?:allow-discrete|ease|ease-in|ease-in-out|ease-out|linear|normal|step-end|step-start)$)/iu;

export function fadeProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  parse(style).walkDecls((declaration) => {
    const name = keyframesName(declaration);
    if (name?.startsWith(FADE_PREFIX) !== true || declaration.prop === 'opacity') {
      return;
    }
    problems.push(
      `${filePath}:${String(startLineNumber(declaration))} changes ${declaration.prop} in ${name}, and a ${FADE_PREFIX} animation only changes opacity`,
    );
  });
  return problems;
}

export function reducedMotionProblems(filePath: string, style: string): ReadonlyArray<string> {
  const root = parse(style);
  const stoppedSelectors = new Set<string>();
  const moving: Declaration[] = [];
  root.walkDecls((declaration) => {
    if (!motionProperties.has(declaration.prop)) {
      return;
    }
    const conditions = mediaConditions(declaration);
    if (
      declaration.value.trim() === STILL_VALUE &&
      conditions.some((condition) => isReducedMotion(condition))
    ) {
      for (const selector of closestRule(declaration)?.selectors ?? []) {
        stoppedSelectors.add(selectorKey(declaration.prop, selector));
      }
    }
    if (!conditions.some((condition) => isMotionGuard(condition)) && isMotion(declaration)) {
      moving.push(declaration);
    }
  });
  const problems: string[] = [];
  for (const declaration of moving) {
    for (const selector of closestRule(declaration)?.selectors ?? []) {
      if (stoppedSelectors.has(selectorKey(declaration.prop, selector))) {
        continue;
      }
      problems.push(
        `${filePath}:${String(startLineNumber(declaration))} animates ${selector} with reduced motion on, move it into prefers-reduced-motion: no-preference or stop it in reduce`,
      );
    }
  }
  return problems;
}

function isFade(animation: string): boolean {
  return animation
    .trim()
    .split(/\s+/u)
    .some((word) => word.startsWith(FADE_PREFIX));
}

function isMotion({ prop, value }: Declaration): boolean {
  if (value.trim() === STILL_VALUE) {
    return false;
  }
  if (!prop.startsWith('transition')) {
    return splitTopLevel(value).some((part) => !isFade(part));
  }
  return splitTopLevel(value).some((part) => {
    const property = list.space(part).find((word) => !timingPattern.test(word)) ?? 'all';
    return !stillTransitionProperties.has(property);
  });
}

function isMotionGuard(condition: string): boolean {
  return list
    .comma(condition)
    .every((query) => movementAllowedPattern.test(query) && !alternativeQueryPattern.test(query));
}

function isReducedMotion(condition: string): boolean {
  return reducedMotionPattern.test(condition) && !negationPattern.test(condition);
}

function selectorKey(property: string, selector: string): string {
  const [motion = property] = property.split('-');
  return `${motion} ${selector.replaceAll(/\s+/gu, ' ').trim()}`;
}
