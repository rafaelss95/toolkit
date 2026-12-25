import typescript from 'typescript';
import { descendants, lineNumberOf } from '#source/checks/syntax-tree';

const CATCH_METHOD_NAME = 'catch';
const chainMethodNames = new Set<string>(['finally', 'then']);

export function promiseProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    if (
      !typescript.isCallExpression(node) ||
      !typescript.isPropertyAccessExpression(node.expression)
    ) {
      continue;
    }
    const { text } = node.expression.name;
    const place = `${source.fileName}:${String(lineNumberOf(node.expression.name))}`;
    if (chainMethodNames.has(text)) {
      problems.push(`${place} chains a promise with ${text}, wait for it with await`);
    } else if (text === CATCH_METHOD_NAME && !typescript.isExpressionStatement(node.parent)) {
      problems.push(
        `${place} waits for a promise that ends in catch, put the await inside try and catch`,
      );
    }
  }
  return problems;
}
