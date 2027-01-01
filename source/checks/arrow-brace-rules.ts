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

function canReturn(
  checker: typescript.TypeChecker,
  arrow: typescript.ArrowFunction,
  call: typescript.CallExpression,
): boolean {
  const signature =
    arrow.type == null
      ? checker.getContextualType(arrow)?.getCallSignatures().at(0)
      : checker.getSignatureFromDeclaration(arrow);
  const returned = signature?.getReturnType();
  const expected = returned == null ? null : (checker.getAwaitedType(returned) ?? returned);
  return (
    expected == null ||
    expected.isTypeParameter() ||
    checker.isTypeAssignableTo(checker.getTypeAtLocation(call), expected)
  );
}

function hasSpareBraces(checker: typescript.TypeChecker, node: typescript.Node): boolean {
  if (!typescript.isArrowFunction(node) || isPromiseExecutor(node) || isSetter(node)) {
    return false;
  }
  const call = onlyCall(node);
  return call != null && isEmptyResult(checker, call) && canReturn(checker, node, call);
}

function holderOf({ parent }: typescript.Node): typescript.Node {
  const isWrapper =
    typescript.isAsExpression(parent) ||
    typescript.isParenthesizedExpression(parent) ||
    typescript.isSatisfiesExpression(parent);
  return isWrapper ? holderOf(parent) : parent;
}

function isEmptyResult(checker: typescript.TypeChecker, call: typescript.Expression): boolean {
  const type = checker.getTypeAtLocation(call);
  const members = type.isUnion() ? type.types : [type];
  return members.every(({ flags }) => (flags & EMPTY_TYPE_FLAGS) !== 0);
}

function isPromiseExecutor(arrow: typescript.ArrowFunction): boolean {
  const holder = holderOf(arrow);
  return (
    typescript.isNewExpression(holder) &&
    typescript.isIdentifier(holder.expression) &&
    holder.expression.text === PROMISE_NAME
  );
}

function isSetter(arrow: typescript.ArrowFunction): boolean {
  const holder = holderOf(arrow);
  return typescript.isPropertyAssignment(holder) && propertyNameText(holder.name) === SETTER_NAME;
}

function onlyCall({ body }: typescript.ArrowFunction): typescript.CallExpression | null {
  if (!typescript.isBlock(body)) {
    return null;
  }
  const [statement, ...others] = body.statements;
  const isOnlyCall =
    statement != null &&
    others.length === 0 &&
    typescript.isExpressionStatement(statement) &&
    typescript.isCallExpression(statement.expression);
  return isOnlyCall ? statement.expression : null;
}
