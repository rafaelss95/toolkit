import type { Node } from 'postcss';
import { AtRule, list, Rule } from 'postcss';

const ALTERNATIVE_QUERY_PATTERN = /\b(?:not|or)\b/iu;
const GROUP_PATTERN =
  /^\s*\((?<content>(?:[^()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*)\)\s*$/u;
const NEGATED_QUERY_PATTERN = /^\s*not\b/iu;
const QUERY_MARK_PATTERN = /[()]|\band\b/giu;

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
  return list.comma(condition).every((query) => isNeeded(query, pattern));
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

function isNeeded(query: string, pattern: RegExp): boolean {
  if (NEGATED_QUERY_PATTERN.test(query)) {
    return false;
  }
  return queryParts(query).some((part) => {
    const { content = '' } = GROUP_PATTERN.exec(part)?.groups ?? {};
    return content.includes('(')
      ? isNeeded(content, pattern)
      : pattern.test(part) && !ALTERNATIVE_QUERY_PATTERN.test(part);
  });
}

function queryParts(query: string): ReadonlyArray<string> {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (const { 0: mark, index } of query.matchAll(QUERY_MARK_PATTERN)) {
    if (mark === '(') {
      depth += 1;
    } else if (mark === ')') {
      depth -= 1;
    } else if (depth === 0) {
      parts.push(query.slice(start, index));
      start = index + mark.length;
    }
  }
  return [parts, [query.slice(start)]].flat();
}

export function startLineNumber(node: Node): number {
  return node.source?.start?.line ?? 1;
}
