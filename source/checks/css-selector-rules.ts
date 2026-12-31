import type { Node, Pseudo } from 'postcss-selector-parser';
import { parse } from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { closestRule, keyframesName, selectorCompounds } from '#source/checks/css-tree';

const COLON_PATTERN = /^::?/u;
const countingPseudoNames = new Set<string>([':nth-child', ':nth-last-child']);
const documentElementNames = new Set<string>(['body', 'html']);
const GLOBAL_PSEUDO_ELEMENT_PATTERN = /^::[a-z-]+(?::[a-z-]+(?:\(:[a-z-]+\))?)*$/u;
const LETTER_START_PATTERN = /^[a-z]/iu;
const logicalPseudoNames = new Set<string>(['has', 'is', 'not', 'where']);
const OF_PATTERN = /^[^"'()[\]]*?\sof\s(?<selector>.*)$/su;
const selectorPseudoNames = new Set<string>([
  ':global',
  ':has',
  ':host',
  ':is',
  ':not',
  ':where',
  '::slotted',
]);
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
    if (keyframesName(rule) != null) {
      return;
    }
    if (hasElementName(selector)) {
      problems.push(`${filePath} selector names an element, use a class: ${selector}`);
    }
    if (
      closestRule(rule) != null ||
      selector.includes(':global(') ||
      isClassBasedSelector(selector)
    ) {
      return;
    }
    problems.push(`${filePath} selector is not a class: ${selector}`);
  });
  return problems;
}

function hasElementName(selector: string): boolean {
  let isFound = false;
  const root = selectorParser().astSync(selector);
  root.walkTags((tag) => {
    isFound ||= !documentElementNames.has(tag.value.toLowerCase()) && isInSelector(tag);
  });
  root.walkPseudos((pseudo) => {
    const counted = OF_PATTERN.exec(pseudo.nodes.join(','))?.groups?.selector ?? '';
    isFound ||= countingPseudoNames.has(pseudo.value.toLowerCase()) && hasElementName(counted);
  });
  return isFound;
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

function isInSelector({ parent }: Pick<Node, 'parent'>): boolean {
  if (parent == null) {
    return true;
  }
  const isRead = parent.type !== 'pseudo' || selectorPseudoNames.has(parent.value.toLowerCase());
  return isRead && isInSelector(parent);
}
