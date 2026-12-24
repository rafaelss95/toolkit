import type { Container } from 'postcss';
import { AtRule, parse, Rule } from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { selectorCompounds } from '#source/checks/css-tree';
import { naturalOrder } from '#source/checks/natural-order';

const conditionalAtRuleNames = new Set<string>(['container', 'media', 'supports']);
const SPACE_PATTERN = /\s+/gu;

export function ruleOrderProblems(filePath: string, style: string): ReadonlyArray<string> {
  return blockProblems(parse(style)).map((problem) => `${filePath} ${problem}`);
}

function blockProblems(block: Container): ReadonlyArray<string> {
  const atRules: string[] = [];
  const imports: string[] = [];
  const problems: string[] = [];
  const selectors: string[] = [];
  block.each((node) => {
    if (node instanceof Rule) {
      const selector = plainText(node.selector);
      if (atRules.length > 0) {
        problems.push(`rule ${selector} comes after an at-rule`);
      }
      selectors.push(selector);
      problems.push(...pseudoClassProblems(selector), ...blockProblems(node));
    }
    if (!(node instanceof AtRule)) {
      return;
    }
    const header = plainText(`@${node.name} ${node.params}`);
    const isConditional = conditionalAtRuleNames.has(node.name);
    if (node.name === 'import') {
      imports.push(header);
    } else if (isConditional && block.type === 'root') {
      problems.push(`has a top-level ${header}, nest it in the rule it changes`);
    } else if (node.nodes != null) {
      atRules.push(header);
    }
    if (isConditional) {
      problems.push(...blockProblems(node));
    }
  });
  return [
    problems,
    misplaced(imports).map((header) => `imports are not alphabetical at ${header}`),
    misplaced(selectors).map((selector) => `rules are not alphabetical at ${selector}`),
    misplaced(atRules).map((header) => `at-rules are not alphabetical at ${header}`),
  ].flat();
}

function misplaced(names: ReadonlyArray<string>): ReadonlyArray<string> {
  return names.filter((name, index) => naturalOrder(names[index - 1] ?? name, name) > 0);
}

function plainText(text: string): string {
  return text.replaceAll(SPACE_PATTERN, ' ').trim();
}

function pseudoClassProblems(selector: string): ReadonlyArray<string> {
  const problems: string[] = [];
  selectorParser()
    .astSync(selector)
    .walk((node) => {
      if (node.type !== 'selector') {
        return;
      }
      for (const compound of selectorCompounds(node)) {
        const pseudoClasses = compound.flatMap((part) =>
          part.type === 'pseudo' && !part.value.startsWith('::')
            ? [String(part).replaceAll(SPACE_PATTERN, '')]
            : [],
        );
        for (const pseudoClass of misplaced(pseudoClasses)) {
          problems.push(`pseudo-classes are not alphabetical at ${pseudoClass}`);
        }
      }
    });
  return problems;
}
