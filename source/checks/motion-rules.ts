import type { Declaration } from 'postcss';
import { list, parse } from 'postcss';
import typescript from 'typescript';
import {
  closestRule,
  everyQueryNeeds,
  keyframesName,
  mediaConditions,
  startLineNumber,
} from '#source/checks/css-tree';
import { isTestFile } from '#source/checks/file-kinds';
import { descendants, lineNumberOf } from '#source/checks/syntax-tree';

const SPACE_PATTERN = /\s+/gu;
const FADE_PREFIX = 'fade-';
const motionProperties = new Set<string>([
  'animation',
  'animation-name',
  'transition',
  'transition-property',
]);
const MOVEMENT_ALLOWED_PATTERN = /\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/iu;
const REDUCED_MOTION_PATTERN =
  /prefers-reduced-motion\s*(?::\s*reduce|\))|\bnot\b[^,]*prefers-reduced-motion/iu;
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
const TIMING_PATTERN =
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

export function motionQueryProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  if (isTestFile(source.fileName)) {
    return [];
  }
  return descendants(source).flatMap((node) =>
    typescript.isStringLiteralLike(node) && REDUCED_MOTION_PATTERN.test(node.text)
      ? [
          `${source.fileName}:${String(lineNumberOf(node))} asks for reduced motion, ask for prefers-reduced-motion: no-preference`,
        ]
      : [],
  );
}

export function reducedMotionProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  parse(style).walkDecls((declaration) => {
    const isGuarded = mediaConditions(declaration).some((condition) =>
      everyQueryNeeds(condition, MOVEMENT_ALLOWED_PATTERN),
    );
    if (!motionProperties.has(declaration.prop) || isGuarded || !isMotion(declaration)) {
      return;
    }
    for (const selector of closestRule(declaration)?.selectors ?? []) {
      problems.push(
        `${filePath}:${String(startLineNumber(declaration))} animates ${selector} with reduced motion on, move it into prefers-reduced-motion: no-preference`,
      );
    }
  });
  return problems;
}

function isFade(animation: string): boolean {
  return animation
    .trim()
    .split(SPACE_PATTERN)
    .some((word) => word.startsWith(FADE_PREFIX));
}

function isMotion({ prop, value }: Declaration): boolean {
  if (value.trim() === STILL_VALUE) {
    return false;
  }
  if (!prop.startsWith('transition')) {
    return list.comma(value).some((part) => !isFade(part));
  }
  return list.comma(value).some((part) => {
    const property = list.space(part).find((word) => !TIMING_PATTERN.test(word)) ?? 'all';
    return !stillTransitionProperties.has(property);
  });
}
