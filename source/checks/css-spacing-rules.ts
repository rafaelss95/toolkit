import type { ChildNode } from 'postcss';
import { parse } from 'postcss';

const BLANK_LINE_PATTERN = /\n[ \t]*\n/u;
const LAST_LINE_PATTERN = /\n([ \t]*)$/u;

enum GapMode {
  KEEP = 'keep',
  NONE = 'none',
  ONE = 'one',
}

export function cssSpacingProblems(filePath: string, text: string): ReadonlyArray<string> {
  const normalized = normalizeCssSpacing(text);
  if (normalized === text) {
    return [];
  }
  return [
    `${filePath} must keep one blank line between CSS rules at line ${String(firstDifferentLineNumber(text, normalized))}`,
  ];
}

export function normalizeCssSpacing(text: string): string {
  const root = parse(text);
  root.raws.after = formattedGap(root.raws.after ?? '', GapMode.KEEP);
  root.walk((node) => {
    const { raws } = node;
    raws.before = formattedGap(raws.before ?? '', gapMode(node));
    if (node.type === 'atrule' || node.type === 'rule') {
      const { raws: blockRaws } = node;
      blockRaws.after = formattedGap(blockRaws.after ?? '', GapMode.KEEP);
    }
  });
  return root.toString();
}

function firstDifferentLineNumber(original: string, normalized: string): number {
  const normalizedLines = normalized.split('\n');
  return (
    original.split('\n').findIndex((line, lineIndex) => line !== normalizedLines[lineIndex]) + 1
  );
}

function formattedGap(gap: string, mode: GapMode): string {
  if (gap.trim().length > 0) {
    return gap;
  }
  const [, indent = ''] = LAST_LINE_PATTERN.exec(gap) ?? [];
  switch (mode) {
    case GapMode.KEEP:
      break;
    case GapMode.NONE:
      return `\n${indent}`;
    case GapMode.ONE:
      return `\n\n${indent}`;
  }
  if (BLANK_LINE_PATTERN.test(gap)) {
    return `\n\n${indent}`;
  }
  return gap.includes('\n') ? `\n${indent}` : gap;
}

function gapMode(node: ChildNode): GapMode {
  const previous = previousNode(node);
  if (node.type === 'comment' || node.type === 'decl' || previous?.type === 'comment') {
    return GapMode.KEEP;
  }
  if (previous == null) {
    return node.parent?.type === 'root' ? GapMode.KEEP : GapMode.NONE;
  }
  return isStatement(previous) && isStatement(node) ? GapMode.NONE : GapMode.ONE;
}

function isStatement(node: ChildNode): boolean {
  return node.type === 'atrule' && node.nodes == null;
}

function previousNode(node: ChildNode): ChildNode | null {
  const siblings: ReadonlyArray<ChildNode> = node.parent?.nodes ?? [];
  return siblings[siblings.indexOf(node) - 1] ?? null;
}
