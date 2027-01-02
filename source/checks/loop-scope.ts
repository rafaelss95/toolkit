import typescript from 'typescript';
import type { ProjectScripts } from '#source/checks/project-program';
import { isTestFile } from '#source/checks/file-kinds';
import {
  descendants,
  isConst,
  isFunctionValue,
  lineNumberOf,
  withoutWrapper,
} from '#source/checks/syntax-tree';

const ABSENT_TYPE_FLAGS = typescript.TypeFlags.Null | typescript.TypeFlags.Undefined;
const listWalks = new Set<string>([
  'every',
  'filter',
  'find',
  'findIndex',
  'findLast',
  'flatMap',
  'forEach',
  'map',
  'reduce',
  'some',
  'sort',
  'toSorted',
]);

export function constantValue(
  checker: typescript.TypeChecker,
  expression: typescript.Expression,
): typescript.Expression {
  const written = withoutWrapper(expression);
  const declaration = typescript.isIdentifier(written)
    ? checker.getSymbolAtLocation(written)?.valueDeclaration
    : null;
  return declaration != null &&
    typescript.isVariableDeclaration(declaration) &&
    isConst(declaration) &&
    declaration.initializer != null
    ? withoutWrapper(declaration.initializer)
    : written;
}

export function isList(checker: typescript.TypeChecker, type: typescript.Type): boolean {
  const members = presentTypes(type);
  return members.length > 0 && members.every((member) => checker.isArrayType(member));
}

function loopAround(node: typescript.Node): typescript.Node | null {
  const { parent } = node;
  if (typescript.isSourceFile(parent)) {
    return null;
  }
  if (typescript.isIterationStatement(parent, false) && parent.statement === node) {
    return parent;
  }
  if (typescript.isFunctionLike(node)) {
    return isWalk(node) ? node : null;
  }
  return loopAround(parent);
}

export function loopProblems(
  { checker, scripts }: ProjectScripts,
  problemOf: (
    checker: typescript.TypeChecker,
    call: MethodCall,
    loop: typescript.Node,
  ) => string | null,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { filePath, source } of scripts) {
    for (const node of isTestFile(filePath) ? [] : descendants(source)) {
      const loop = isMethodCall(node) ? loopAround(node) : null;
      const problem = loop != null && isMethodCall(node) ? problemOf(checker, node, loop) : null;
      if (problem != null) {
        problems.push(`${filePath}:${String(lineNumberOf(node))} ${problem}`);
      }
    }
  }
  return problems;
}

export function presentTypes(type: typescript.Type): ReadonlyArray<typescript.Type> {
  const members = type.isUnion() ? type.types : [type];
  return members.filter(({ flags }) => (flags & ABSENT_TYPE_FLAGS) === 0);
}

export function readsFrom(
  checker: typescript.TypeChecker,
  expression: typescript.Node,
  scope: typescript.Node,
): boolean {
  return descendants(expression).some(
    (node) =>
      typescript.isIdentifier(node) &&
      !isPropertyName(node) &&
      (valueSymbol(checker, node)?.declarations ?? []).some((declaration) =>
        isInside(declaration, scope),
      ),
  );
}

function isInside(node: typescript.Node, scope: typescript.Node): boolean {
  return (
    node.getSourceFile() === scope.getSourceFile() && node.pos >= scope.pos && node.end <= scope.end
  );
}

export function isMethodCall(node: typescript.Node): node is MethodCall {
  return (
    typescript.isCallExpression(node) && typescript.isPropertyAccessExpression(node.expression)
  );
}

function isPropertyName(node: typescript.Identifier): boolean {
  return typescript.isPropertyAccessExpression(node.parent) && node.parent.name === node;
}

function isWalk(node: typescript.Node): boolean {
  const { parent } = node;
  return (
    isFunctionValue(node) &&
    isMethodCall(parent) &&
    parent.arguments.at(0) === node &&
    listWalks.has(parent.expression.name.text)
  );
}

function valueSymbol(
  checker: typescript.TypeChecker,
  node: typescript.Identifier,
): typescript.Symbol | undefined {
  return typescript.isShorthandPropertyAssignment(node.parent)
    ? checker.getShorthandAssignmentValueSymbol(node.parent)
    : checker.getSymbolAtLocation(node);
}

export type MethodCall = MethodCallee & typescript.CallExpression;
type MethodCallee = { expression: typescript.PropertyAccessExpression };
