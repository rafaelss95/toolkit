import typescript from 'typescript';
import type { CollectionNode } from '#source/checks/collection-types';
import { collectionNodesOf } from '#source/checks/collection-types';
import { isLogical } from '#source/checks/syntax-tree';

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
    const signature = checker.getResolvedSignature(expression);
    return collectionNodesOf(checker, signature?.declaration?.type);
  }
  if (typescript.isElementAccessExpression(expression)) {
    return keyedSources(checker, expression);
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
  const symbol = linkedSymbol(checker, declaration);
  return symbol == null ? [] : symbolSources(checker, symbol);
}

function linkedSymbol(
  checker: typescript.TypeChecker,
  declaration: typescript.Declaration,
): typescript.Symbol | null {
  if (typescript.isBindingElement(declaration)) {
    return boundProperty(checker, declaration);
  }
  if (typescript.isShorthandPropertyAssignment(declaration)) {
    return checker.getShorthandAssignmentValueSymbol(declaration) ?? null;
  }
  return typescript.isParameter(declaration) ? expectedParameter(checker, declaration) : null;
}

function boundProperty(
  checker: typescript.TypeChecker,
  { name, parent, propertyName }: typescript.BindingElement,
): typescript.Symbol | null {
  const key = propertyName ?? name;
  return typescript.isObjectBindingPattern(parent) && typescript.isIdentifier(key)
    ? (checker.getTypeAtLocation(parent).getProperty(key.text) ?? null)
    : null;
}

function expectedParameter(
  checker: typescript.TypeChecker,
  parameter: typescript.ParameterDeclaration,
): typescript.Symbol | null {
  const { parent } = parameter;
  if (!typescript.isArrowFunction(parent) && !typescript.isFunctionExpression(parent)) {
    return null;
  }
  const signature = checker.getContextualType(parent)?.getCallSignatures().at(0);
  const symbol = signature?.getParameters().at(parent.parameters.indexOf(parameter));
  return symbol?.valueDeclaration === parameter ? null : (symbol ?? null);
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
    typescript.isPropertyDeclaration(node) ||
    typescript.isVariableDeclaration(node) ||
    (typescript.isParameter(node) && (node.type ?? node.initializer) != null)
  );
}

function keyedSources(
  checker: typescript.TypeChecker,
  { argumentExpression, expression }: typescript.ElementAccessExpression,
): ReadonlyArray<CollectionNode> {
  const owner = checker.getTypeAtLocation(expression);
  const key = checker.getTypeAtLocation(argumentExpression);
  return (key.isUnion() ? key.types : [key]).flatMap((member) => {
    const property = member.isStringLiteral() ? owner.getProperty(member.value) : undefined;
    return property == null ? [] : symbolSources(checker, property);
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
