import typescript from 'typescript';
import type { CollectionNode } from '#source/checks/collection-types';
import {
  collectionNodesOf,
  isChangeable,
  namedProperties,
  settledType,
  valueParameters,
} from '#source/checks/collection-types';
import { presentTypes } from '#source/checks/loop-scope';
import { isFunctionValue, isLogical } from '#source/checks/syntax-tree';

export function sourcesOf(
  checker: typescript.TypeChecker,
  expression: typescript.Expression,
): ReadonlyArray<CollectionNode> {
  if (isPassing(expression)) {
    return sourcesOf(checker, expression.expression);
  }
  const sides = sidesOf(expression);
  if (sides.length > 0) {
    return sides.flatMap((side) => sourcesOf(checker, side));
  }
  if (typescript.isCallExpression(expression)) {
    return callSources(checker, expression);
  }
  if (typescript.isElementAccessExpression(expression)) {
    const owner = checker.getTypeAtLocation(expression.expression);
    return keyedProperties(checker, owner, expression.argumentExpression).flatMap((property) =>
      symbolSources(checker, property),
    );
  }
  const symbol = symbolOf(checker, expression);
  return symbol == null ? [] : symbolSources(checker, symbol);
}

function sidesOf(expression: typescript.Expression): ReadonlyArray<typescript.Expression> {
  if (typescript.isConditionalExpression(expression)) {
    return [expression.whenTrue, expression.whenFalse];
  }
  return isFallback(expression) ? [expression.left, expression.right] : [];
}

function callSources(
  checker: typescript.TypeChecker,
  call: typescript.CallExpression,
): ReadonlyArray<CollectionNode> {
  const signature = checker.getResolvedSignature(call);
  const sources = collectionNodesOf(checker, signature?.declaration?.type);
  return sources.length === 0 && isChangeable(settledType(checker, checker.getTypeAtLocation(call)))
    ? call.arguments.flatMap((argument) => sourcesOf(checker, argument))
    : sources;
}

export function symbolSources(
  checker: typescript.TypeChecker,
  symbol: typescript.Symbol,
): ReadonlyArray<CollectionNode> {
  const isImported = (symbol.flags & typescript.SymbolFlags.Alias) !== 0;
  const original = isImported ? checker.getAliasedSymbol(symbol) : symbol;
  return (original.declarations ?? []).flatMap((declaration) =>
    declarationSources(checker, declaration),
  );
}

function declarationSources(
  checker: typescript.TypeChecker,
  declaration: typescript.Declaration,
): ReadonlyArray<CollectionNode> {
  if (typescript.isParameter(declaration) && declaration.type == null) {
    return parameterSources(checker, declaration);
  }
  if (isValued(declaration)) {
    return declaration.type == null && declaration.initializer != null
      ? sourcesOf(checker, declaration.initializer)
      : collectionNodesOf(checker, declaration.type);
  }
  if (typescript.isGetAccessor(declaration) || typescript.isPropertySignature(declaration)) {
    return collectionNodesOf(checker, declaration.type);
  }
  if (typescript.isPropertyAssignment(declaration)) {
    return sourcesOf(checker, declaration.initializer);
  }
  return linkedSymbols(checker, declaration).flatMap((symbol) => symbolSources(checker, symbol));
}

function linkedSymbols(
  checker: typescript.TypeChecker,
  declaration: typescript.Declaration,
): ReadonlyArray<typescript.Symbol> {
  if (typescript.isBindingElement(declaration)) {
    return boundProperties(checker, declaration);
  }
  return typescript.isShorthandPropertyAssignment(declaration)
    ? [checker.getShorthandAssignmentValueSymbol(declaration) ?? []].flat()
    : [];
}

function boundProperties(
  checker: typescript.TypeChecker,
  { name, parent, propertyName }: typescript.BindingElement,
): ReadonlyArray<typescript.Symbol> {
  const key = propertyName ?? name;
  if (!typescript.isObjectBindingPattern(parent)) {
    return [];
  }
  const owner = checker.getTypeAtLocation(parent);
  if (typescript.isComputedPropertyName(key)) {
    return keyedProperties(checker, owner, key.expression);
  }
  const isNamed = typescript.isIdentifier(key) || typescript.isStringLiteral(key);
  return isNamed ? [owner.getProperty(key.text) ?? []].flat() : [];
}

function parameterSources(
  checker: typescript.TypeChecker,
  parameter: typescript.ParameterDeclaration,
): ReadonlyArray<CollectionNode> {
  const { initializer, parent } = parameter;
  const index = valueParameters(parent.parameters).indexOf(parameter);
  const expected = expectedSignatures(checker, parent).flatMap((signature) => {
    const symbol = signature.getParameters()[index];
    return symbol == null || symbol.valueDeclaration === parameter
      ? []
      : symbolSources(checker, symbol);
  });
  return initializer == null ? expected : [expected, sourcesOf(checker, initializer)].flat();
}

export function expectedSignatures(
  checker: typescript.TypeChecker,
  node: typescript.Node,
): ReadonlyArray<typescript.Signature> {
  return expectedFunctions(checker, node).flatMap((expected) =>
    presentTypes(expected).flatMap((type) => type.getCallSignatures().slice(0, 1)),
  );
}

function expectedFunctions(
  checker: typescript.TypeChecker,
  node: typescript.Node,
): ReadonlyArray<typescript.Type> {
  if (isFunctionValue(node)) {
    return [checker.getContextualType(node) ?? []].flat();
  }
  if (!typescript.isMethodDeclaration(node) || !typescript.isObjectLiteralExpression(node.parent)) {
    return [];
  }
  const owner = checker.getContextualType(node.parent);
  return namedProperties(checker, owner, node.name).map((property) =>
    checker.getTypeOfSymbol(property),
  );
}

export function isFallback(node: typescript.Node): node is typescript.BinaryExpression {
  return (
    isLogical(node) ||
    (typescript.isBinaryExpression(node) &&
      node.operatorToken.kind === typescript.SyntaxKind.QuestionQuestionToken)
  );
}

export function isPassing(node: typescript.Node): node is PassingExpression {
  return (
    typescript.isAsExpression(node) ||
    typescript.isAwaitExpression(node) ||
    typescript.isParenthesizedExpression(node) ||
    typescript.isSatisfiesExpression(node)
  );
}

function isValued(node: typescript.Declaration): node is ValuedDeclaration {
  return (
    typescript.isParameter(node) ||
    typescript.isPropertyDeclaration(node) ||
    typescript.isVariableDeclaration(node)
  );
}

function keyedProperties(
  checker: typescript.TypeChecker,
  owner: typescript.Type,
  keyExpression: typescript.Expression,
): ReadonlyArray<typescript.Symbol> {
  const key = checker.getTypeAtLocation(keyExpression);
  return (key.isUnion() ? key.types : [key]).flatMap((member) => {
    const property = member.isStringLiteral() ? owner.getProperty(member.value) : undefined;
    return property ?? [];
  });
}

function symbolOf(
  checker: typescript.TypeChecker,
  expression: typescript.Expression,
): typescript.Symbol | undefined {
  return typescript.isShorthandPropertyAssignment(expression.parent)
    ? checker.getShorthandAssignmentValueSymbol(expression.parent)
    : checker.getSymbolAtLocation(
        typescript.isPropertyAccessExpression(expression) ? expression.name : expression,
      );
}

type PassingExpression =
  | typescript.AsExpression
  | typescript.AwaitExpression
  | typescript.ParenthesizedExpression
  | typescript.SatisfiesExpression;

type ValuedDeclaration =
  | typescript.ParameterDeclaration
  | typescript.PropertyDeclaration
  | typescript.VariableDeclaration;
