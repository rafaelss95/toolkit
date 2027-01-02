import typescript from 'typescript';
import type { CollectionNode } from '#source/checks/collection-types';
import type { Receiver } from '#source/checks/collection-uses';
import { expectedSignatures, sourcesOf, symbolSources } from '#source/checks/collection-sources';
import { collectionNodesOf, isChangeable, settledType } from '#source/checks/collection-types';
import { namedReceivers, receiversOf, wholeValue } from '#source/checks/collection-uses';
import { presentTypes } from '#source/checks/loop-scope';
import { isFunctionValue } from '#source/checks/syntax-tree';

const CONSTRUCTOR_NAME = typescript.InternalSymbolName.Constructor;
const heldCollectionsByType = new WeakMap<typescript.Type, ReadonlyArray<HeldCollection>>();

export function passesOf(
  checker: typescript.TypeChecker,
  node: typescript.Node,
): ReadonlyArray<CollectionPass> {
  if (typescript.isClassElement(node) || typescript.isFunctionDeclaration(node)) {
    return [overloadPasses(checker, node), memberPasses(checker, node)].flat();
  }
  if (isFunctionValue(node)) {
    return functionPasses(checker, node);
  }
  if (!isReading(node)) {
    return [];
  }
  const type = settledType(checker, checker.getTypeAtLocation(node));
  return isChangeable(type)
    ? pairs(sourcesOf(checker, node), receiversOf(checker, node))
    : [
        functionPasses(checker, node),
        shapePasses(checker, type, () => expectedType(checker, node)),
      ].flat();
}

function expectedType(
  checker: typescript.TypeChecker,
  node: typescript.Expression,
): typescript.Type | undefined {
  return checker.getContextualType(wholeValue(node));
}

function functionPasses(
  checker: typescript.TypeChecker,
  node: typescript.Expression,
): ReadonlyArray<CollectionPass> {
  if (isCalled(node)) {
    return [];
  }
  const type = checker.getTypeAtLocation(node);
  const given = type.getCallSignatures().at(0);
  const built = type.getConstructSignatures().at(0);
  const expected = given == null && built == null ? null : expectedType(checker, node);
  return (expected == null ? [] : presentTypes(expected)).flatMap((target) =>
    [
      signaturePasses(checker, given, target.getCallSignatures().at(0)),
      signaturePasses(checker, built, target.getConstructSignatures().at(0)),
    ].flat(),
  );
}

function isCalled(node: typescript.Node): boolean {
  const { parent } = node;
  return typescript.isCallExpression(parent) && parent.expression === node;
}

function isReading(node: typescript.Node): node is typescript.Expression {
  if (typescript.isIdentifier(node)) {
    return isValueName(node);
  }
  return (
    typescript.isCallExpression(node) ||
    typescript.isElementAccessExpression(node) ||
    typescript.isPropertyAccessExpression(node)
  );
}

function isValueName(node: typescript.Identifier): boolean {
  const { parent } = node;
  const isName =
    ('name' in parent && parent.name === node) ||
    typescript.isImportSpecifier(parent) ||
    typescript.isTypeNode(parent);
  return typescript.isShorthandPropertyAssignment(parent) || !isName;
}

function memberPasses(
  checker: typescript.TypeChecker,
  member: typescript.ClassElement | typescript.FunctionDeclaration,
): ReadonlyArray<CollectionPass> {
  const { name, parent } = member;
  if (typescript.isMethodDeclaration(member) && typescript.isObjectLiteralExpression(parent)) {
    const given = checker.getSignatureFromDeclaration(member);
    return expectedSignatures(checker, member).flatMap((expected) =>
      signaturePasses(checker, given, expected),
    );
  }
  if (name == null || !typescript.isClassLike(parent)) {
    return [];
  }
  const given = checker.getTypeAtLocation(member);
  const bases = (parent.heritageClauses ?? []).flatMap(({ types }) => types);
  return bases.flatMap((base) => {
    const property = checker.getTypeAtLocation(base).getProperty(name.getText());
    if (property == null) {
      return [];
    }
    const [signature] = given.getCallSignatures();
    if (signature != null) {
      const expected = checker.getTypeOfSymbol(property);
      return signaturePasses(checker, signature, expected.getCallSignatures().at(0));
    }
    const type = typescript.isPropertyDeclaration(member) ? member.type : undefined;
    return pairs(collectionNodesOf(checker, type), symbolReceivers(checker, property));
  });
}

function overloadPasses(
  checker: typescript.TypeChecker,
  node: typescript.Node,
): ReadonlyArray<CollectionPass> {
  if (!isImplementation(node)) {
    return [];
  }
  const given = checker.getSignatureFromDeclaration(node);
  const symbol = typescript.isConstructorDeclaration(node)
    ? checker.getTypeAtLocation(node.parent).symbol.members?.get(CONSTRUCTOR_NAME)
    : checker.getSymbolAtLocation(node.name ?? node);
  return (symbol?.declarations ?? []).flatMap((declaration) =>
    typescript.isFunctionLike(declaration)
      ? signaturePasses(checker, given, checker.getSignatureFromDeclaration(declaration))
      : [],
  );
}

function isImplementation(node: typescript.Node): node is Implementation {
  return (
    (typescript.isConstructorDeclaration(node) ||
      typescript.isFunctionDeclaration(node) ||
      typescript.isMethodDeclaration(node)) &&
    node.body != null
  );
}

function pairs(
  givers: ReadonlyArray<CollectionNode>,
  receivers: ReadonlyArray<Receiver>,
): ReadonlyArray<CollectionPass> {
  return givers.flatMap((giver) => receivers.map((receiver) => ({ giver, receiver })));
}

function parameterCollections(
  checker: typescript.TypeChecker,
  parameter: typescript.Node | undefined,
): ReadonlyArray<CollectionNode> {
  return parameter != null && typescript.isParameter(parameter)
    ? collectionNodesOf(checker, parameter.type)
    : [];
}

function shapePasses(
  checker: typescript.TypeChecker,
  given: typescript.Type,
  readExpected: () => typescript.Type | undefined,
): ReadonlyArray<CollectionPass> {
  const fields = presentTypes(settledType(checker, given)).flatMap((type) =>
    heldCollections(checker, type),
  );
  const expected = fields.length === 0 ? null : readExpected();
  if (expected == null || given === expected) {
    return [];
  }
  const shapes = presentTypes(settledType(checker, expected));
  return fields.flatMap(({ givers, property }) =>
    shapes.flatMap((shape) => {
      const wanted = shape.getProperty(property.name);
      return wanted == null || wanted === property
        ? []
        : pairs(givers, symbolReceivers(checker, wanted));
    }),
  );
}

function heldCollections(
  checker: typescript.TypeChecker,
  type: typescript.Type,
): ReadonlyArray<HeldCollection> {
  const known = heldCollectionsByType.get(type);
  if (known != null) {
    return known;
  }
  const isObject = (type.flags & typescript.TypeFlags.StructuredType) !== 0;
  const fields = (isObject ? type.getProperties() : []).flatMap((property) => {
    const givers = symbolSources(checker, property);
    return givers.length === 0 ? [] : [{ givers, property }];
  });
  heldCollectionsByType.set(type, fields);
  return fields;
}

function signaturePasses(
  checker: typescript.TypeChecker,
  given: typescript.Signature | undefined,
  expected: typescript.Signature | undefined,
): ReadonlyArray<CollectionPass> {
  const givenDeclaration = given?.declaration;
  const expectedDeclaration = expected?.declaration;
  const isSame = givenDeclaration === expectedDeclaration;
  if (given == null || expected == null || givenDeclaration == null || isSame) {
    return [];
  }
  return [
    pairs(
      collectionNodesOf(checker, givenDeclaration.type),
      namedReceivers(
        collectionNodesOf(checker, expectedDeclaration?.type),
        expected.getReturnType(),
      ),
    ),
    shapePasses(checker, given.getReturnType(), () => expected.getReturnType()),
    parameterPasses(checker, givenDeclaration.parameters, expectedDeclaration?.parameters ?? []),
  ].flat();
}

function parameterPasses(
  checker: typescript.TypeChecker,
  given: ReadonlyArray<typescript.Node>,
  expected: ReadonlyArray<typescript.Node>,
): ReadonlyArray<CollectionPass> {
  return given.flatMap((parameter, index) =>
    pairs(parameterCollections(checker, expected[index]), parameterCollections(checker, parameter)),
  );
}

function symbolReceivers(
  checker: typescript.TypeChecker,
  symbol: typescript.Symbol,
): ReadonlyArray<Receiver> {
  return namedReceivers(symbolSources(checker, symbol), checker.getTypeOfSymbol(symbol));
}

export type CollectionPass = { giver: CollectionNode; receiver: Receiver };
type HeldCollection = { givers: ReadonlyArray<CollectionNode>; property: typescript.Symbol };
type Implementation =
  | typescript.ConstructorDeclaration
  | typescript.FunctionDeclaration
  | typescript.MethodDeclaration;
