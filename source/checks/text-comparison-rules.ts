import typescript from 'typescript';
import type { ProjectScripts } from '#source/checks/project-program';
import { descendants, lineNumberOf } from '#source/checks/syntax-tree';

const orderOperators = new Set<typescript.SyntaxKind>([
  typescript.SyntaxKind.GreaterThanEqualsToken,
  typescript.SyntaxKind.GreaterThanToken,
  typescript.SyntaxKind.LessThanEqualsToken,
  typescript.SyntaxKind.LessThanToken,
]);

export function textComparisonProblems({
  checker,
  scripts,
}: ProjectScripts): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { filePath, source } of scripts) {
    for (const node of descendants(source)) {
      if (!isOrderComparison(node)) {
        continue;
      }
      const isText = [node.left, node.right].some((side) =>
        holdsText(checker, checker.getTypeAtLocation(side)),
      );
      if (isText) {
        problems.push(
          `${filePath}:${String(lineNumberOf(node.operatorToken))} compares texts with ${node.operatorToken.getText()}, which goes letter by letter. Compare the numbers or the dates they stand for, and put a list of texts in order with toSorted`,
        );
      }
    }
  }
  return problems;
}

function holdsText(checker: typescript.TypeChecker, type: typescript.Type): boolean {
  const knownType = checker.getBaseConstraintOfType(type) ?? type;
  return knownType.isUnionOrIntersection()
    ? knownType.types.some((part) => holdsText(checker, part))
    : (knownType.flags & typescript.TypeFlags.StringLike) !== 0;
}

function isOrderComparison(node: typescript.Node): node is typescript.BinaryExpression {
  return typescript.isBinaryExpression(node) && orderOperators.has(node.operatorToken.kind);
}
