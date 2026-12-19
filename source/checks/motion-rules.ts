import type { Declaration } from 'postcss';
import { parse } from 'postcss';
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
const reducedMotionPattern = /prefers-reduced-motion\s*:\s*reduce/u;
const reducedMotionPreferencePattern = /prefers-reduced-motion/u;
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
      conditions.some((condition) => reducedMotionPattern.test(condition))
    ) {
      for (const selector of closestRule(declaration)?.selectors ?? []) {
        stoppedSelectors.add(selectorKey(declaration.prop, selector));
      }
    }
    if (
      !conditions.some((condition) => reducedMotionPreferencePattern.test(condition)) &&
      isMotion(declaration)
    ) {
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
        `${filePath}:${String(startLineNumber(declaration))} animates ${selector} outside prefers-reduced-motion, move it into no-preference or stop it in reduce`,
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
    const [property = ''] = part.trim().split(/\s+/u);
    return !stillTransitionProperties.has(property);
  });
}

function selectorKey(property: string, selector: string): string {
  const [motion = property] = property.split('-');
  return `${motion} ${selector.replaceAll(/\s+/gu, ' ').trim()}`;
}
