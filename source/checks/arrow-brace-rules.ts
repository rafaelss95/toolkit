import typescript from 'typescript';
import type { ProjectScripts } from '#source/checks/project-program';
import { descendants, lineNumberOf, propertyNameText } from '#source/checks/syntax-tree';

const EMPTY_TYPE_FLAGS = typescript.TypeFlags.VoidLike | typescript.TypeFlags.Never;
const PROMISE_NAME = 'Promise';
const SETTER_NAME = 'set';

export function arrowBraceProblems({ checker, scripts }: ProjectScripts): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { filePath, source } of scripts) {
    for (const node of descendants(source)) {
      if (!hasSpareBraces(checker, node)) {
        continue;
      }
      problems.push(
        `${filePath}:${String(lineNumberOf(node))} wraps the only call of an arrow function in braces, write the call right after =>`,
      );
    }
  }
  return problems;
}

function hasSpareBraces(checker: typescript.TypeChecker, node: typescript.Node): boolean {
  const call = onlyCall(node);
  return (
    call != null && !isPromiseExecutor(node) && !isSetter(node) && isEmptyResult(checker, call)
  );
}

function isEmptyResult(checker: typescript.TypeChecker, call: typescript.Expression): boolean {
  const type = checker.getTypeAtLocation(call);
  const members = type.isUnion() ? type.types : [type];
  return members.every(({ flags }) => (flags & EMPTY_TYPE_FLAGS) !== 0);
}

function isPromiseExecutor({ parent }: typescript.Node): boolean {
  return (
    typescript.isNewExpression(parent) &&
    typescript.isIdentifier(parent.expression) &&
    parent.expression.text === PROMISE_NAME
  );
}

function isSetter({ parent }: typescript.Node): boolean {
  return typescript.isPropertyAssignment(parent) && propertyNameText(parent.name) === SETTER_NAME;
}

function onlyCall(node: typescript.Node): typescript.CallExpression | null {
  if (!typescript.isArrowFunction(node) || !typescript.isBlock(node.body)) {
    return null;
  }
  const [statement, ...others] = node.body.statements;
  const isOnlyCall =
    statement != null &&
    others.length === 0 &&
    typescript.isExpressionStatement(statement) &&
    typescript.isCallExpression(statement.expression);
  return isOnlyCall ? statement.expression : null;
}
