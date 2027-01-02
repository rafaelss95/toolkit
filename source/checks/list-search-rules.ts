import typescript from 'typescript';
import type { ProjectScripts } from '#source/checks/project-program';
import type { FunctionValue } from '#source/checks/syntax-tree';
import {
  constantValue,
  declarationOf,
  isList,
  isMethodCall,
  loopProblems,
  presentTypes,
  readsFrom,
} from '#source/checks/loop-scope';
import { descendants, isConst, isFunctionValue, withoutWrapper } from '#source/checks/syntax-tree';

const BOUNDED_TYPE_FLAGS =
  typescript.TypeFlags.BooleanLike |
  typescript.TypeFlags.EnumLike |
  typescript.TypeFlags.NumberLiteral |
  typescript.TypeFlags.StringLiteral;
const listChanges = new Set<string>([
  'pop',
  'push',
  'reverse',
  'shift',
  'sort',
  'splice',
  'unshift',
]);
const GROUP_ADVICE = 'group it with Map.groupBy() before the loop';
const MAP_ADVICE = 'build a Map by that key before the loop';
const searches = new Map<string, SearchAdvice>([
  ['filter', { several: GROUP_ADVICE, single: GROUP_ADVICE }],
  ['find', { several: GROUP_ADVICE, single: MAP_ADVICE }],
  ['findIndex', { several: GROUP_ADVICE, single: MAP_ADVICE }],
  ['findLast', { several: GROUP_ADVICE, single: MAP_ADVICE }],
  ['some', { several: null, single: 'build a Set of those keys before the loop' }],
]);

export function listSearchProblems(project: ProjectScripts): ReadonlyArray<string> {
  return loopProblems(project, (checker, call, loop) => {
    const { expression: list, name } = call.expression;
    const advice = searches.get(name.text);
    const search = call.arguments.at(0);
    if (advice == null || search == null || !isFunctionValue(search)) {
      return null;
    }
    const isSingle = conditionsOf(search.body).length === 1;
    const fix = isSingle ? advice.single : advice.several;
    return fix != null && isSteady(checker, list, loop) && comparesKey(checker, search, loop)
      ? `goes through ${list.getText()} again on each turn of a loop, ${fix}`
      : null;
  });
}

function comparesKey(
  checker: typescript.TypeChecker,
  search: FunctionValue,
  loop: typescript.Node,
): boolean {
  return conditionsOf(search.body).some((condition) => {
    if (
      !typescript.isBinaryExpression(condition) ||
      condition.operatorToken.kind !== typescript.SyntaxKind.EqualsEqualsEqualsToken
    ) {
      return false;
    }
    const { left, right } = condition;
    return [
      { key: left, value: right },
      { key: right, value: left },
    ].some(
      ({ key, value }) =>
        readsFrom(checker, key, search) &&
        !readsFrom(checker, value, search) &&
        readsFrom(checker, value, loop) &&
        !isBounded(checker, value),
    );
  });
}

function conditionsOf(body: typescript.ConciseBody): ReadonlyArray<typescript.Expression> {
  if (typescript.isBlock(body)) {
    return [];
  }
  const condition = withoutWrapper(body);
  return typescript.isBinaryExpression(condition) &&
    condition.operatorToken.kind === typescript.SyntaxKind.AmpersandAmpersandToken
    ? [conditionsOf(condition.left), conditionsOf(condition.right)].flat()
    : [condition];
}

function isBounded(checker: typescript.TypeChecker, value: typescript.Expression): boolean {
  return presentTypes(checker.getTypeAtLocation(value)).every(
    ({ flags }) => (flags & BOUNDED_TYPE_FLAGS) !== 0,
  );
}

function isChangedIn(list: typescript.Expression, loop: typescript.Node): boolean {
  const name = list.getText();
  const writtenNames = new Set([name, `${name}.length`]);
  return descendants(loop).some((node) => {
    if (isMethodCall(node)) {
      const { expression, name: method } = node.expression;
      return listChanges.has(method.text) && expression.getText() === name;
    }
    return (
      typescript.isBinaryExpression(node) &&
      node.operatorToken.kind === typescript.SyntaxKind.EqualsToken &&
      writtenNames.has(node.left.getText())
    );
  });
}

function isFixed(checker: typescript.TypeChecker, start: typescript.Expression): boolean {
  if (!typescript.isIdentifier(start)) {
    return start.kind === typescript.SyntaxKind.ThisKeyword;
  }
  const declaration = declarationOf(checker, start);
  return (
    declaration == null || !typescript.isVariableDeclaration(declaration) || isConst(declaration)
  );
}

function isSteady(
  checker: typescript.TypeChecker,
  list: typescript.Expression,
  loop: typescript.Node,
): boolean {
  const isOutside =
    isList(checker, checker.getTypeAtLocation(list)) && !readsFrom(checker, list, loop);
  const isSame = isFixed(checker, startOf(list)) && !isChangedIn(list, loop);
  return isOutside && isSame && !isWrittenOut(constantValue(checker, list));
}

function isWrittenOut(value: typescript.Expression): boolean {
  return (
    typescript.isArrayLiteralExpression(value) &&
    value.elements.length > 0 &&
    !value.elements.some((element) => typescript.isSpreadElement(element))
  );
}

function startOf(expression: typescript.Expression): typescript.Expression {
  return typescript.isCallExpression(expression) ||
    typescript.isElementAccessExpression(expression) ||
    typescript.isPropertyAccessExpression(expression)
    ? startOf(expression.expression)
    : expression;
}

type SearchAdvice = { several: string | null; single: string };
