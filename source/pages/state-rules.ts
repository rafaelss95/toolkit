import type { Page } from '@playwright/test';
import type { Node, Selector } from 'postcss-selector-parser';
import selectorParser from 'postcss-selector-parser';

const ANY_ELEMENT_SELECTOR = ':is(*)';
const oppositePseudoClasses = new Set<string>([':has', ':not']);

export async function stateRules(page: Page, stateName: string): Promise<ReadonlyArray<StateRule>> {
  const rules: StateRule[] = [];
  for (const { properties, selector } of await page.evaluate(writtenRules, stateName)) {
    for (const part of selectorParser().astSync(selector).nodes) {
      const owner = stateOwner(part, stateName);
      if (owner == null) {
        continue;
      }
      rules.push({ properties, selector: owner });
    }
  }
  return rules;
}

function isInOpposite(node: Node): boolean {
  let { parent } = node;
  while (parent != null) {
    if (oppositePseudoClasses.has(parent.value ?? '')) {
      return true;
    }
    ({ parent } = parent);
  }
  return false;
}

function stateOwner(selector: Selector, stateName: string): string | null {
  selector.walkPseudos((pseudoClass) => {
    if (pseudoClass.value === stateName && !isInOpposite(pseudoClass)) {
      pseudoClass.replaceWith(selectorParser.pseudo({ value: ANY_ELEMENT_SELECTOR }));
    }
  });
  let hasState = false;
  let isInPseudoElement = false;
  let owner: string | null = null;
  let read = '';
  for (const node of selector.nodes) {
    const isCombinator = node.type === 'combinator';
    isInPseudoElement =
      !isCombinator && (isInPseudoElement || selectorParser.isPseudoElement(node));
    if (isInPseudoElement) {
      continue;
    }
    const text = String(node);
    hasState = !isCombinator && (hasState || text.includes(ANY_ELEMENT_SELECTOR));
    read += text;
    owner = hasState ? read.trim() : owner;
  }
  return owner;
}

function writtenRules(stateName: string): ReadonlyArray<StateRule> {
  const found: StateRule[] = [];
  const read = (rules: CSSRuleList, parentSelector: string): void => {
    for (const rule of rules) {
      if (rule instanceof CSSMediaRule && !matchMedia(rule.conditionText).matches) {
        continue;
      }
      const selector =
        rule instanceof CSSStyleRule
          ? rule.selectorText.replaceAll('&', `:is(${parentSelector})`)
          : parentSelector;
      if ('style' in rule && rule.style instanceof CSSStyleDeclaration) {
        found.push({ properties: [...rule.style], selector });
      }
      if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) {
        read(rule.cssRules, selector);
      }
    }
  };
  for (const sheet of [[...document.styleSheets], document.adoptedStyleSheets].flat()) {
    const isReadable = sheet.href == null || new URL(sheet.href).origin === location.origin;
    if (isReadable) {
      read(sheet.cssRules, '');
    }
  }
  return found.filter(
    ({ properties, selector }) => properties.length > 0 && selector.includes(stateName),
  );
}

export type StateRule = { properties: ReadonlyArray<string>; selector: string };
