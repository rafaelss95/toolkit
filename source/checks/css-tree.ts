import type { Node } from 'postcss';
import type { Node as SelectorNode, Selector } from 'postcss-selector-parser';
import { AtRule, list, Rule } from 'postcss';

const ALTERNATIVE_QUERY_PATTERN = /\b(?:not|or)\b/iu;
const GROUP_PATTERN =
  /^\s*\((?<content>(?:[^()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*)\)\s*$/u;
const NEGATED_QUERY_PATTERN = /^\s*not\b/iu;
const QUERY_MARK_PATTERN = /[()]|\band\b/giu;

export function ancestorNodes(node: Node): ReadonlyArray<Node> {
  const { parent } = node;
  return parent == null ? [] : [[parent], ancestorNodes(parent)].flat();
}

export function closestRule(node: Node): Rule | null {
  return ancestorNodes(node).find((ancestor) => ancestor instanceof Rule) ?? null;
}

export function everyQueryNeeds(condition: string, pattern: RegExp): boolean {
  return list.comma(condition).every((query) => isNeeded(query, pattern));
}

export function keyframesName(node: Node): string | null {
  const [name = null] = atRuleParameters(node, 'keyframes');
  return name;
}

export function mediaConditions(node: Node): ReadonlyArray<string> {
  return atRuleParameters(node, 'media');
}

function atRuleParameters(node: Node, name: string): ReadonlyArray<string> {
  return ancestorNodes(node).flatMap((ancestor) =>
    ancestor instanceof AtRule && ancestor.name.toLowerCase() === name ? [ancestor.params] : [],
  );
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

export function selectorCompounds(selector: Selector): ReadonlyArray<ReadonlyArray<SelectorNode>> {
  const compounds: SelectorNode[][] = [[]];
  for (const node of selector.nodes) {
    if (node.type === 'combinator') {
      compounds.push([]);
      continue;
    }
    compounds.at(-1)?.push(node);
  }
  return compounds.filter((compound) => compound.length > 0);
}

export function startLineNumber(node: Node): number {
  return node.source?.start?.line ?? 1;
}
