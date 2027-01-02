import typescript from 'typescript';
import type { CollectionNode } from '#source/checks/collection-types';
import { isFallback, isPassing, sourcesOf, symbolSources } from '#source/checks/collection-sources';
import { collectionNodesOf, isChangeable, settledType } from '#source/checks/collection-types';

const UNKNOWN_RECEIVER = null;
const changeNames = new Set<string>([
  'add',
  'catch',
  'clear',
  'copyWithin',
  'delete',
  'fill',
  'pop',
  'push',
  'reverse',
  'set',
  'shift',
  'sort',
  'splice',
  'then',
  'unshift',
]);
const countOperators = new Set<typescript.SyntaxKind>([
  typescript.SyntaxKind.MinusMinusToken,
  typescript.SyntaxKind.PlusPlusToken,
]);

export function receiversOf(
  checker: typescript.TypeChecker,
  expression: typescript.Expression,
): ReadonlyArray<Receiver> {
  const value = wholeValue(expression);
  return isChange(value) ? [UNKNOWN_RECEIVER] : valueReceivers(checker, value);
}

export function wholeValue(expression: typescript.Expression): typescript.Expression {
  const { parent } = expression;
  const isSide =
    isPassing(parent) ||
    isFallback(parent) ||
    (typescript.isConditionalExpression(parent) && parent.condition !== expression);
  return isSide ? wholeValue(parent) : expression;
}

function isAssigned(node: typescript.Node): boolean {
  const { parent } = node;
  if (typescript.isBinaryExpression(parent)) {
    return parent.left === node && isAssignment(parent);
  }
  return (
    typescript.isDeleteExpression(parent) ||
    typescript.isPostfixUnaryExpression(parent) ||
    (typescript.isPrefixUnaryExpression(parent) && countOperators.has(parent.operator))
  );
}

function isAssignment({ operatorToken: { kind } }: typescript.BinaryExpression): boolean {
  return (
    kind >= typescript.SyntaxKind.FirstAssignment && kind <= typescript.SyntaxKind.LastAssignment
  );
}

function isChange(value: typescript.Expression): boolean {
  const { parent } = value;
  if (typescript.isElementAccessExpression(parent)) {
    return parent.expression === value && isAssigned(parent);
  }
  return (
    typescript.isPropertyAccessExpression(parent) &&
    (changeNames.has(parent.name.text) || isAssigned(parent))
  );
}

function valueReceivers(
  checker: typescript.TypeChecker,
  value: typescript.Expression,
): ReadonlyArray<Receiver> {
  const { parent } = value;
  if (typescript.isCallExpression(parent) || typescript.isNewExpression(parent)) {
    return argumentReceivers(checker, value, parent);
  }
  if (typescript.isBinaryExpression(parent)) {
    return parent.right === value && isAssignment(parent)
      ? namedReceivers(sourcesOf(checker, parent.left), checker.getTypeAtLocation(parent.left))
      : [];
  }
  const written = writtenReceivers(checker, value);
  return written.length > 0 ? written : expectedReceivers(checker, value);
}

function argumentReceivers(
  checker: typescript.TypeChecker,
  value: typescript.Expression,
  call: CallOrNew,
): ReadonlyArray<Receiver> {
  const parameter = receivingParameter(checker, value, call);
  if (parameter?.type == null) {
    return expectedReceivers(checker, value);
  }
  const { flags } = checker.getTypeFromTypeNode(parameter.type);
  if ((flags & typescript.TypeFlags.TypeParameter) !== 0 && call.typeArguments == null) {
    return isChangeable(settledType(checker, checker.getTypeAtLocation(call)))
      ? receiversOf(checker, call)
      : [];
  }
  const receivers = collectionNodesOf(checker, parameter.type);
  return receivers.length > 0 ? receivers : expectedReceivers(checker, value);
}

function expectedReceivers(
  checker: typescript.TypeChecker,
  value: typescript.Expression,
): ReadonlyArray<Receiver> {
  const type = checker.getContextualType(value);
  return type == null ? [] : namedReceivers([], settledType(checker, type));
}

export function namedReceivers(
  receivers: ReadonlyArray<CollectionNode>,
  type: typescript.Type,
): ReadonlyArray<Receiver> {
  return receivers.length === 0 && isChangeable(type) ? [UNKNOWN_RECEIVER] : receivers;
}

function receivingParameter(
  checker: typescript.TypeChecker,
  value: typescript.Expression,
  call: CallOrNew,
): typescript.ParameterDeclaration | null {
  const position = call.arguments?.indexOf(value) ?? -1;
  const parameter = checker.getResolvedSignature(call)?.declaration?.parameters[position];
  const isSingle =
    parameter != null && typescript.isParameter(parameter) && parameter.dotDotDotToken == null;
  return position !== -1 && isSingle ? parameter : null;
}

function receivingProperty(
  checker: typescript.TypeChecker,
  parent: typescript.Node,
): typescript.Symbol | null {
  if (typescript.isPropertyAssignment(parent) || typescript.isShorthandPropertyAssignment(parent)) {
    const type = checker.getContextualType(parent.parent);
    return type?.getProperty(parent.name.getText()) ?? null;
  }
  if (typescript.isJsxExpression(parent) && typescript.isJsxAttribute(parent.parent)) {
    const type = checker.getContextualType(parent.parent.parent);
    return type?.getProperty(parent.parent.name.getText()) ?? null;
  }
  return null;
}

function writtenReceivers(
  checker: typescript.TypeChecker,
  value: typescript.Expression,
): ReadonlyArray<Receiver> {
  const { parent } = value;
  if (typescript.isVariableDeclaration(parent) || typescript.isPropertyDeclaration(parent)) {
    return collectionNodesOf(checker, parent.type);
  }
  if (typescript.isReturnStatement(parent) || typescript.isArrowFunction(parent)) {
    const owner = typescript.findAncestor(parent, typescript.isFunctionLike);
    return collectionNodesOf(checker, owner?.type);
  }
  const property = receivingProperty(checker, parent);
  return property == null ? [] : symbolSources(checker, property);
}

type CallOrNew = typescript.CallExpression | typescript.NewExpression;
export type Receiver = CollectionNode | null;
