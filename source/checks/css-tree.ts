import type { Node } from 'postcss';
import { AtRule, list, Rule } from 'postcss';

const alternativeQueryPattern = /\b(?:not|or)\b/iu;

export function closestRule(node: Node): Rule | null {
  let parent = node.parent;
  while (parent != null) {
    if (parent instanceof Rule) {
      return parent;
    }
    ({ parent } = parent);
  }
  return null;
}

export function everyQueryNeeds(condition: string, pattern: RegExp): boolean {
  return list
    .comma(condition)
    .every((query) => pattern.test(query) && !alternativeQueryPattern.test(query));
}

export function keyframesName(node: Node): string | null {
  let parent = node.parent;
  while (parent != null) {
    if (parent instanceof AtRule && parent.name === 'keyframes') {
      return parent.params;
    }
    ({ parent } = parent);
  }
  return null;
}

export function mediaConditions(node: Node): ReadonlyArray<string> {
  const conditions: string[] = [];
  let parent = node.parent;
  while (parent != null) {
    if (parent instanceof AtRule && parent.name === 'media') {
      conditions.push(parent.params);
    }
    ({ parent } = parent);
  }
  return conditions;
}

export function startLineNumber(node: Node): number {
  return node.source?.start?.line ?? 1;
}
