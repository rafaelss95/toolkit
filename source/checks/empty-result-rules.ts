import typescript from 'typescript';
import { descendants, placeOf } from '#source/checks/syntax-tree';

export function emptyResultProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    if (
      !typescript.isReturnStatement(node) ||
      node.expression == null ||
      !typescript.isStringLiteralLike(node.expression) ||
      node.expression.text.length > 0
    ) {
      continue;
    }
    problems.push(`${placeOf(node)} returns an empty string for no result, return null`);
  }
  return problems;
}
