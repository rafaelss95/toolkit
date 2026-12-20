import type { Container, Declaration, Node } from 'postcss';
import { AtRule, parse, Rule } from 'postcss';
import selectorParser from 'postcss-selector-parser';
import {
  customMediaDefinitions,
  mediaConditionsOverlap,
  projectCustomMedia,
} from '#source/checks/media-queries';

const NEXT_DECLARATION_COUNT = 1;
const excludedAtRuleNames = new Set<string>(['font-face', 'keyframes']);
const shorthandPrefixes = [
  ['animation-', 'animation'],
  ['background-', 'background'],
  ['column-gap', 'gap'],
  ['flex-basis', 'flex'],
  ['flex-grow', 'flex'],
  ['flex-shrink', 'flex'],
  ['font-', 'font'],
  ['grid-template-', 'grid-template'],
  ['inset-', 'inset'],
  ['margin-', 'margin'],
  ['outline-color', 'outline'],
  ['outline-style', 'outline'],
  ['outline-width', 'outline'],
  ['overflow-', 'overflow'],
  ['padding-', 'padding'],
  ['row-gap', 'gap'],
  ['transition-', 'transition'],
] as const;
const physicalInsetNames = new Set<string>(['bottom', 'left', 'right', 'top']);

export function overrideProblems(filePath: string, style: string): ReadonlyArray<string> {
  const declarations = styledDeclarations(parse(style));
  const definitions = new Map(
    [[...projectCustomMedia()], [...customMediaDefinitions(style)]].flat(),
  );
  const overlaps = new Map<string, boolean>();
  const isOverlap = (one: ReadonlyArray<string>, other: ReadonlyArray<string>): boolean => {
    const key = JSON.stringify([one, other]);
    const isKnownOverlap = overlaps.get(key) ?? mediaConditionsOverlap(one, other, definitions);
    overlaps.set(key, isKnownOverlap);
    return isKnownOverlap;
  };
  const problems = new Set<string>();
  for (const [index, one] of declarations.entries()) {
    for (const other of declarations.slice(index + NEXT_DECLARATION_COUNT)) {
      if (
        one.source === other.source ||
        !isOverride(one, other) ||
        !isOverlap(one.conditions, other.conditions)
      ) {
        continue;
      }
      problems.add(
        `${filePath} sets ${other.property} in "${other.selector}" over "${one.selector}"`,
      );
    }
  }
  return [...problems];
}

function areExclusive(one: SelectorShape, other: SelectorShape): boolean {
  if (one.pseudoElement !== other.pseudoElement) {
    return true;
  }
  if (
    excludesAny(one.excluded, other.simpleSelectors) ||
    excludesAny(other.excluded, one.simpleSelectors)
  ) {
    return true;
  }
  return one.valued.some(([name, value]) =>
    other.valued.some(([otherName, otherValue]) => name === otherName && value !== otherValue),
  );
}

function excludesAny(
  excluded: ReadonlyArray<ReadonlyArray<string>>,
  simpleSelectors: ReadonlyArray<string>,
): boolean {
  return excluded.some(
    (compound) =>
      compound.length > 0 && compound.every((simple) => simpleSelectors.includes(simple)),
  );
}

function familyOf(property: string): string {
  if (physicalInsetNames.has(property)) {
    return 'inset';
  }
  for (const [prefix, family] of shorthandPrefixes) {
    if (property.startsWith(prefix)) {
      return family;
    }
  }
  return property;
}

function isOverride(one: StyledDeclaration, other: StyledDeclaration): boolean {
  if (!propertiesCollide(one.property, other.property)) {
    return false;
  }
  if (!sharesIdentity(one.shape, other.shape) || !sharesAncestors(one.shape, other.shape)) {
    return false;
  }
  return !areExclusive(one.shape, other.shape);
}

function propertiesCollide(one: string, other: string): boolean {
  if (one === other) {
    return true;
  }
  return familyOf(one) === other || familyOf(other) === one;
}

function selectorShape(selector: string): SelectorShape {
  const root = selectorParser().astSync(selector);
  const [first] = root.nodes;
  const nodes = first?.nodes ?? [];
  const lastCombinator = nodes.findLastIndex((node) => node.type === 'combinator');
  const ancestors: string[] = [];
  for (const node of nodes.slice(0, Math.max(lastCombinator, 0))) {
    if (node.type === 'combinator') {
      continue;
    }
    ancestors.push(node.toString().trim());
  }
  return { ...compoundShape(nodes.slice(lastCombinator + NEXT_DECLARATION_COUNT)), ancestors };
}

function excludedSelectors(node: selectorParser.Pseudo): ReadonlyArray<ReadonlyArray<string>> {
  return node.nodes.map((argument) => argument.nodes.map((part) => part.toString().trim()));
}

function compoundShape(
  nodes: ReadonlyArray<selectorParser.Node>,
): Omit<SelectorShape, 'ancestors'> {
  const simpleSelectors: string[] = [];
  const excluded: ReadonlyArray<string>[] = [];
  const valued: [string, string][] = [];
  let pseudoElement = '';
  for (const node of nodes) {
    if (node.type === 'pseudo' && node.value.startsWith('::')) {
      pseudoElement = node.toString();
      continue;
    }
    if (node.type === 'pseudo' && node.value === ':not') {
      excluded.push(...excludedSelectors(node));
      continue;
    }
    if (node.type === 'attribute' && node.value != null) {
      valued.push([node.attribute, node.value]);
    }
    if (node.type === 'pseudo' && node.nodes.length > 0) {
      valued.push([node.value, node.nodes.toString()]);
    }
    simpleSelectors.push(node.toString().trim());
  }
  const identity = simpleSelectors.filter(
    (simple) => !simple.startsWith(':') || simple.startsWith(':nth'),
  );
  return { excluded, identity, pseudoElement, simpleSelectors, valued };
}

function sharesAncestors(one: SelectorShape, other: SelectorShape): boolean {
  const isOneInOther = one.ancestors.every((simple) => other.ancestors.includes(simple));
  const isOtherInOne = other.ancestors.every((simple) => one.ancestors.includes(simple));
  return isOneInOther || isOtherInOne;
}

function sharesIdentity(one: SelectorShape, other: SelectorShape): boolean {
  const isOneInOther = one.identity.every((simple) => other.simpleSelectors.includes(simple));
  const isOtherInOne = other.identity.every((simple) => one.simpleSelectors.includes(simple));
  return isOneInOther || isOtherInOne;
}

function styledDeclarations(root: Container): ReadonlyArray<StyledDeclaration> {
  const declarations: StyledDeclaration[] = [];
  root.walkDecls((declaration: Declaration) => {
    const conditions: string[] = [];
    let selectors: ReadonlyArray<string> = [];
    let parent: Node | undefined = declaration.parent;
    while (parent != null) {
      if (parent instanceof AtRule && excludedAtRuleNames.has(parent.name)) {
        return;
      }
      if (parent instanceof AtRule && parent.name === 'media') {
        conditions.push(parent.params);
      }
      if (parent instanceof Rule && selectors.length === 0) {
        ({ selectors } = parent);
      }
      parent = parent.parent;
    }
    for (const selector of selectors) {
      declarations.push({
        conditions,
        property: declaration.prop.toLowerCase(),
        selector,
        shape: selectorShape(selector),
        source: declaration,
      });
    }
  });
  return declarations;
}

type SelectorShape = {
  ancestors: ReadonlyArray<string>;
  excluded: ReadonlyArray<ReadonlyArray<string>>;
  identity: ReadonlyArray<string>;
  pseudoElement: string;
  simpleSelectors: ReadonlyArray<string>;
  valued: ReadonlyArray<readonly [string, string]>;
};

type StyledDeclaration = {
  conditions: ReadonlyArray<string>;
  property: string;
  selector: string;
  shape: SelectorShape;
  source: Declaration;
};
