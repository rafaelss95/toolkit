import typescript from 'typescript';
import { presentTypes } from '#source/checks/loop-scope';

const READ_PATTERN = /^(?:readonly |Readonly|Iterable<)/u;
const readonlyNames = new Map<string, string>([
  ['Array', 'ReadonlyArray'],
  ['Map', 'ReadonlyMap'],
  ['Set', 'ReadonlySet'],
]);
const wrapperNames = new Set<string>(['Awaitable', 'Promise', 'PromiseLike']);

export function collectionNodesOf(
  checker: typescript.TypeChecker,
  node: typescript.Node | undefined,
  outerAliases: ReadonlyArray<typescript.Node> = [],
): ReadonlyArray<CollectionNode> {
  if (node == null) {
    return [];
  }
  if (isCollectionNode(node)) {
    return [node];
  }
  if (typescript.isParenthesizedTypeNode(node)) {
    return collectionNodesOf(checker, node.type, outerAliases);
  }
  if (typescript.isUnionTypeNode(node)) {
    return node.types.some((member) => READ_PATTERN.test(member.getText()))
      ? []
      : node.types.flatMap((member) => collectionNodesOf(checker, member, outerAliases));
  }
  return typescript.isTypeReferenceNode(node) ? namedCollections(checker, node, outerAliases) : [];
}

function namedCollections(
  checker: typescript.TypeChecker,
  node: typescript.TypeReferenceNode,
  outerAliases: ReadonlyArray<typescript.Node>,
): ReadonlyArray<CollectionNode> {
  if (wrapperNames.has(node.typeName.getText())) {
    return (node.typeArguments ?? []).flatMap((member) =>
      collectionNodesOf(checker, member, outerAliases),
    );
  }
  const alias = aliasOf(checker, node.typeName);
  return alias == null || outerAliases.includes(alias)
    ? []
    : collectionNodesOf(checker, alias.type, [...outerAliases, alias]);
}

export function isChangeable(type: typescript.Type): boolean {
  const names = presentTypes(type).map((member) => member.getSymbol()?.name ?? '');
  return (
    names.some((name) => readonlyNames.has(name)) &&
    names.every((name) => !name.startsWith('Readonly') && !name.endsWith('Iterable'))
  );
}

export function namedProperties(
  checker: typescript.TypeChecker,
  type: typescript.Type | undefined,
  name: typescript.Node,
): ReadonlyArray<typescript.Symbol> {
  const key = checker.getSymbolAtLocation(name)?.name ?? name.getText();
  return (type == null ? [] : presentTypes(type)).flatMap(
    (member) => member.getProperty(key) ?? [],
  );
}

export function readonlyText(node: CollectionNode): string {
  if (typescript.isArrayTypeNode(node)) {
    const { elementType } = node;
    const item = typescript.isParenthesizedTypeNode(elementType) ? elementType.type : elementType;
    return `ReadonlyArray<${item.getText()}>`;
  }
  return `Readonly${node.getText()}`;
}

export function settledType(
  checker: typescript.TypeChecker,
  type: typescript.Type,
): typescript.Type {
  const isPromise = presentTypes(type).some((member) =>
    wrapperNames.has(member.getSymbol()?.name ?? ''),
  );
  return isPromise ? (checker.getAwaitedType(type) ?? type) : type;
}

export function valueParameters(
  parameters: ReadonlyArray<typescript.Node>,
): ReadonlyArray<typescript.ParameterDeclaration> {
  return parameters.filter(
    (parameter): parameter is typescript.ParameterDeclaration =>
      typescript.isParameter(parameter) && parameter.name.getText() !== 'this',
  );
}

function aliasOf(
  checker: typescript.TypeChecker,
  name: typescript.EntityName,
): typescript.TypeAliasDeclaration | null {
  const symbol = checker.getSymbolAtLocation(name);
  const isImported = symbol != null && (symbol.flags & typescript.SymbolFlags.Alias) !== 0;
  const original = isImported ? checker.getAliasedSymbol(symbol) : symbol;
  return original?.declarations?.find((entry) => typescript.isTypeAliasDeclaration(entry)) ?? null;
}

function isCollectionNode(node: typescript.Node): node is CollectionNode {
  return (
    typescript.isArrayTypeNode(node) ||
    (typescript.isTypeReferenceNode(node) && readonlyNames.has(node.typeName.getText()))
  );
}

export type CollectionNode = typescript.ArrayTypeNode | typescript.TypeReferenceNode;
