import type { AtRule, ChildNode, Container, Rule } from 'postcss';
import { parse } from 'postcss';
import { sortStyleOrder } from '#source/checks/css-order-rules';
import { naturalOrder } from '#source/checks/natural-order';

const FIXED_ORDER_PATTERN = /\/\*|@layer\b/iu;
const SPACE_PATTERN = /\s+/gu;
const conditionalAtRules = new Set<string>(['container', 'media', 'supports']);

export function sortedStyle(text: string): string {
  if (FIXED_ORDER_PATTERN.test(text)) {
    return text;
  }
  const root = parse(text);
  endDeclarations(root);
  sortBlocks(root);
  return sortStyleOrder(root.toString());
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

function endDeclarations(container: Container): void {
  const blocks = (container.nodes ?? []).filter((node) => isBlock(node));
  for (const block of blocks) {
    block.raws.semicolon = true;
    endDeclarations(block);
  }
}

function hasSortedBlocks(node: ChildNode): node is Block {
  return node.type === 'rule' || (node.type === 'atrule' && conditionalAtRules.has(node.name));
}

function isBlock(node: ChildNode): node is Block {
  return node.type === 'rule' || (node.type === 'atrule' && node.nodes != null);
}

function sortBlocks(container: Container): void {
  const nodes = container.nodes ?? [];
  for (const block of nodes.filter((node) => hasSortedBlocks(node))) {
    sortBlocks(block);
  }
  const blocks = nodes.filter((node) => isBlock(node));
  const spaces = blocks.map(({ raws }) => raws.before);
  const sorted = blocks.toSorted(blockOrder);
  let blockIndex = 0;
  for (const [index, node] of nodes.entries()) {
    const block = isBlock(node) ? sorted[blockIndex] : null;
    if (block == null) {
      continue;
    }
    nodes[index] = block;
    block.raws.before = spaces[blockIndex] ?? '';
    blockIndex += 1;
  }
}

type Block = AtRule | Rule;
