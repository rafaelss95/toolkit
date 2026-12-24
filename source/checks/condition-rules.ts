import typescript from 'typescript';
import { descendants, isLogical, placeOf } from '#source/checks/syntax-tree';

const MAXIMUM_CONDITION_COUNT = 4;

export function conditionProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    if (!isLogical(node) || isLogical(outerNode(node))) {
      continue;
    }
    const conditionCount = conditionsIn(node);
    if (conditionCount <= MAXIMUM_CONDITION_COUNT) {
      continue;
    }
    problems.push(
      `${placeOf(node)} joins ${String(conditionCount)} conditions in one expression, keep at most ${String(MAXIMUM_CONDITION_COUNT)} by naming the parts or moving them into functions`,
    );
  }
  return problems;
}

function conditionsIn(node: typescript.Expression): number {
  if (typescript.isParenthesizedExpression(node)) {
    return conditionsIn(node.expression);
  }
  return isLogical(node) ? conditionsIn(node.left) + conditionsIn(node.right) : 1;
}

function outerNode(node: typescript.Node): typescript.Node {
  let { parent } = node;
  while (typescript.isParenthesizedExpression(parent)) {
    ({ parent } = parent);
  }
  return parent;
}
