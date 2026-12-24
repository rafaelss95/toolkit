import type { Node, Pseudo } from 'postcss-selector-parser';
import { parse } from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { closestRule, keyframesName, selectorCompounds } from '#source/checks/css-tree';

const COLON_PATTERN = /^::?/u;
const GLOBAL_PSEUDO_ELEMENT_PATTERN = /^::[a-z-]+(?::[a-z-]+(?:\(:[a-z-]+\))?)*$/u;
const LETTER_START_PATTERN = /^[a-z]/iu;
const logicalPseudoNames = new Set<string>(['has', 'is', 'not', 'where']);
const SPACE_PATTERN = /\s+/gu;
const statePseudoNames = new Set<string>([
  'active',
  'after',
  'before',
  'checked',
  'disabled',
  'empty',
  'first-child',
  'focus',
  'focus-visible',
  'focus-within',
  'hover',
  'last-child',
  'nth-child',
  'nth-last-child',
  'only-child',
  'optional',
  'placeholder-shown',
  'required',
  'root',
  'target',
]);
const UNIVERSAL_RESET_SELECTOR = '*, *::before, *::after';

export function selectorProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  parse(style).walkRules((rule) => {
    const { selector } = rule;
    if (
      closestRule(rule) != null ||
      keyframesName(rule) != null ||
      selector.includes(':global(') ||
      isClassBasedSelector(selector)
    ) {
      return;
    }
    problems.push(`${filePath} selector is not a class: ${selector}`);
  });
  return problems;
}

function isClassBasedNode(node: Node, index: number): boolean {
  if (selectorParser.isPseudo(node)) {
    return isClassBasedPseudo(node, index > 0);
  }
  if (selectorParser.isTag(node)) {
    return node.namespace == null && LETTER_START_PATTERN.test(node.value);
  }
  return !selectorParser.isIdentifier(node) && !selectorParser.isUniversal(node);
}

function isClassBasedPseudo(pseudo: Pseudo, hasAnchor: boolean): boolean {
  const name = pseudo.value.toLowerCase().replace(COLON_PATTERN, '');
  if (pseudo.nodes.length > 0 && logicalPseudoNames.has(name)) {
    return isClassBasedSelector(pseudo.nodes.join(','));
  }
  return hasAnchor || statePseudoNames.has(name) || name.startsWith('view-transition');
}

function isClassBasedSelector(selector: string): boolean {
  const normalized = selector.replaceAll(SPACE_PATTERN, ' ').trim();
  return (
    normalized === UNIVERSAL_RESET_SELECTOR ||
    GLOBAL_PSEUDO_ELEMENT_PATTERN.test(normalized) ||
    selectorParser()
      .astSync(selector)
      .nodes.every((complex) =>
        selectorCompounds(complex).every((compound) =>
          compound.every((node, index) => isClassBasedNode(node, index)),
        ),
      )
  );
}
