import typescript from 'typescript';
import { descendants } from '#source/checks/syntax-tree';

const MAXIMUM_CONDITION_COUNT = 4;
const logicalOperators = new Set<typescript.SyntaxKind>([
  typescript.SyntaxKind.AmpersandAmpersandToken,
  typescript.SyntaxKind.BarBarToken,
]);

export function conditionProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    if (!isLogical(node) || isLogical(outerNode(node))) {
      continue;
    }
    const conditionCount = conditionsIn(node);
    if (conditionCount <= MAXIMUM_CONDITION_COUNT) {
      continue;
    }
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    problems.push(
      `${filePath}:${String(line + 1)} joins ${String(conditionCount)} conditions in one expression, keep at most ${String(MAXIMUM_CONDITION_COUNT)} by naming the parts or moving them into functions`,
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

function isLogical(node: typescript.Node): node is typescript.BinaryExpression {
  return typescript.isBinaryExpression(node) && logicalOperators.has(node.operatorToken.kind);
}

function outerNode(node: typescript.Node): typescript.Node {
  let { parent } = node;
  while (typescript.isParenthesizedExpression(parent)) {
    ({ parent } = parent);
  }
  return parent;
}
