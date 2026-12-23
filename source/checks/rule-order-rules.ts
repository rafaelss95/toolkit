import type { Selector } from 'postcss-selector-parser';
import selectorParser from 'postcss-selector-parser';
import { matchingBrace, readUntilBraceOrSemicolon, skipGap } from '#source/checks/css-text';
import { naturalOrder } from '#source/checks/natural-order';

const SPACE_PATTERN = /\s+/gu;
const CONDITIONAL_AT_RULE_PATTERN = /^@(?:container|media|supports)\b/u;

export function ruleOrderProblems(filePath: string, text: string): ReadonlyArray<string> {
  return blockProblems(filePath, text, { end: text.length, isTopLevel: true, start: 0 });
}

function blockProblems(filePath: string, text: string, block: Block): ReadonlyArray<string> {
  const problems: string[] = [];
  let order: OrderState = { atRule: null, importStatement: null, selector: null };
  for (
    let cursor = skipGap(text, block.start, block.end);
    cursor < block.end;
    cursor = skipGap(text, cursor, block.end)
  ) {
    const stop = readUntilBraceOrSemicolon(text, cursor, block.end);
    const header = text.slice(cursor, stop).replaceAll(SPACE_PATTERN, ' ').trim();
    if (text.charAt(stop) !== '{') {
      problems.push(...statementProblems(filePath, header, order));
      order = orderAfterStatement(order, header);
      cursor = stop + 1;
      continue;
    }
    const close = matchingBrace(text, stop);
    cursor = close + 1;
    problems.push(...headerProblems(filePath, header, order, block.isTopLevel));
    order = orderAfterHeader(order, header, block.isTopLevel);
    if (header.startsWith('@') && !CONDITIONAL_AT_RULE_PATTERN.test(header)) {
      continue;
    }
    problems.push(
      ...blockProblems(filePath, text, { end: close, isTopLevel: false, start: stop + 1 }),
    );
  }
  return problems;
}

function headerProblems(
  filePath: string,
  header: string,
  order: OrderState,
  isTopLevel: boolean,
): ReadonlyArray<string> {
  if (CONDITIONAL_AT_RULE_PATTERN.test(header) && isTopLevel) {
    return [`${filePath} has a top-level ${header}, nest it in the rule it changes`];
  }
  const problems: string[] = [];
  if (header.startsWith('@')) {
    if (order.atRule != null && naturalOrder(order.atRule, header) > 0) {
      problems.push(`${filePath} at-rules are not alphabetical at ${header}`);
    }
    return problems;
  }
  if (order.atRule != null) {
    problems.push(`${filePath} rule ${header} comes after an at-rule`);
  }
  if (order.selector != null && naturalOrder(order.selector, header) > 0) {
    problems.push(`${filePath} rules are not alphabetical at ${header}`);
  }
  problems.push(...pseudoClassProblems(filePath, header));
  return problems;
}

function orderAfterHeader(order: OrderState, header: string, isTopLevel: boolean): OrderState {
  if (CONDITIONAL_AT_RULE_PATTERN.test(header) && isTopLevel) {
    return order;
  }
  return header.startsWith('@') ? { ...order, atRule: header } : { ...order, selector: header };
}

function orderAfterStatement(order: OrderState, statement: string): OrderState {
  return statement.startsWith('@import') ? { ...order, importStatement: statement } : order;
}

function pseudoClassProblems(filePath: string, header: string): ReadonlyArray<string> {
  const problems: string[] = [];
  selectorParser((root) => {
    root.walk((node) => {
      if (node.type !== 'selector') {
        return;
      }
      for (const compound of compoundPseudoClasses(node)) {
        for (const [index, pseudoClass] of compound.entries()) {
          const previous = compound[index - 1];
          if (previous != null && naturalOrder(previous, pseudoClass) > 0) {
            problems.push(`${filePath} pseudo-classes are not alphabetical at ${pseudoClass}`);
          }
        }
      }
    });
  }).processSync(header);
  return problems;
}

function compoundPseudoClasses(selector: Selector): ReadonlyArray<ReadonlyArray<string>> {
  const compounds: string[][] = [[]];
  for (const node of selector.nodes) {
    if (node.type === 'combinator') {
      compounds.push([]);
    } else if (node.type === 'pseudo' && !node.value.startsWith('::')) {
      compounds.at(-1)?.push(node.toString().replaceAll(SPACE_PATTERN, ''));
    }
  }
  return compounds;
}

function statementProblems(
  filePath: string,
  statement: string,
  order: OrderState,
): ReadonlyArray<string> {
  if (!statement.startsWith('@import')) {
    return [];
  }
  const problems: string[] = [];
  if (order.importStatement != null && naturalOrder(order.importStatement, statement) > 0) {
    problems.push(`${filePath} imports are not alphabetical at ${statement}`);
  }
  return problems;
}

type Block = { end: number; isTopLevel: boolean; start: number };

type OrderState = {
  atRule: string | null;
  importStatement: string | null;
  selector: string | null;
};
