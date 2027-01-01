import type { AtRule, ChildNode, Container, Rule } from 'postcss';
import { parse } from 'postcss';
import { declarationRuns, sortedDeclarations } from '#source/checks/css-order-rules';
import { naturalOrder } from '#source/checks/natural-order';

const FIXED_ORDER_PATTERN = /\/\*|@layer\b/iu;
const SPACE_PATTERN = /\s+/gu;
const conditionalAtRules = new Set<string>(['container', 'media', 'supports']);

export function sortedStyle(text: string): string {
  if (FIXED_ORDER_PATTERN.test(text)) {
    return text;
  }
  const root = parse(text);
  sortBlocks(root);
  root.walk((node) => {
    if (isBlock(node)) {
      const { raws } = node;
      raws.semicolon = true;
    }
  });
  for (const declarations of declarationRuns(root)) {
    placeInOrder(sortedDeclarations(declarations));
  }
  return String(root);
}

function blockHeader(block: Block): string {
  const header = block.type === 'rule' ? block.selector : `@${block.name} ${block.params}`;
  return header.replaceAll(SPACE_PATTERN, ' ').trim();
}

function blockOrder(one: Block, other: Block): number {
  if (one.type !== other.type) {
    return one.type === 'rule' ? -1 : 1;
  }
  return naturalOrder(blockHeader(one), blockHeader(other));
}

function hasSortedBlocks(node: ChildNode): node is Block {
  return node.type === 'rule' || (node.type === 'atrule' && conditionalAtRules.has(node.name));
}

function isBlock(node: ChildNode): node is Block {
  return node.type === 'rule' || (node.type === 'atrule' && node.nodes != null);
}

function placeInOrder(sorted: ReadonlyArray<ChildNode>): void {
  const [first] = sorted;
  const nodes = first?.parent?.nodes ?? [];
  const moved = new Set(sorted);
  const places = [...nodes.entries()].filter(([, node]) => moved.has(node));
  const spaces = places.map(([, { raws }]) => raws.before);
  for (const [order, node] of sorted.entries()) {
    const [index = 0] = places[order] ?? [];
    nodes[index] = node;
    node.raws.before = spaces[order] ?? '';
  }
}

function sortBlocks(container: Container): void {
  const nodes = container.nodes ?? [];
  for (const block of nodes.filter((node) => hasSortedBlocks(node))) {
    sortBlocks(block);
  }
  placeInOrder(nodes.filter((node) => isBlock(node)).toSorted(blockOrder));
}

type Block = AtRule | Rule;
