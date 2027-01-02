import typescript from 'typescript';
import type { MethodCall } from '#source/checks/loop-scope';
import type { ProjectScripts } from '#source/checks/project-program';
import { constantValue, isMethodCall, loopProblems } from '#source/checks/loop-scope';
import { withoutWrapper } from '#source/checks/syntax-tree';

export function listCopyProblems(project: ProjectScripts): ReadonlyArray<string> {
  return loopProblems(project, (checker, call) => {
    const map = call.expression.expression.getText();
    return call.expression.name.text === 'set' && copiesEntry(checker, call, map)
      ? `copies a whole list of ${map} to add to it on each turn of a loop, group with Map.groupBy() or push into the list`
      : null;
  });
}

function copiesEntry(
  checker: typescript.TypeChecker,
  { arguments: [, value] }: MethodCall,
  map: string,
): boolean {
  const list = value == null ? null : withoutWrapper(value);
  const elements = list != null && typescript.isArrayLiteralExpression(list) ? list.elements : [];
  return elements.some(
    (element) =>
      typescript.isSpreadElement(element) &&
      readsEntry(knownList(checker, element.expression), map),
  );
}

function knownList(
  checker: typescript.TypeChecker,
  expression: typescript.Expression,
): typescript.Expression {
  const value = constantValue(checker, expression);
  return typescript.isBinaryExpression(value) &&
    value.operatorToken.kind === typescript.SyntaxKind.QuestionQuestionToken
    ? knownList(checker, value.left)
    : value;
}

function readsEntry(node: typescript.Node, map: string): boolean {
  return (
    isMethodCall(node) &&
    node.expression.name.text === 'get' &&
    node.expression.expression.getText() === map
  );
}
