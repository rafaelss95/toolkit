import typescript from 'typescript';
import { descendants } from '#source/checks/syntax-tree';

export function emptyResultProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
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
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    problems.push(
      `${filePath}:${String(line + 1)} returns an empty string for no result, return null`,
    );
  }
  return problems;
}
