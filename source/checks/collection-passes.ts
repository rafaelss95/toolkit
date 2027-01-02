import typescript from 'typescript';
import type { CollectionNode } from '#source/checks/collection-types';
import type { Receiver } from '#source/checks/collection-uses';
import { sourcesOf, symbolSources } from '#source/checks/collection-sources';
import { collectionNodesOf, isChangeable, settledType } from '#source/checks/collection-types';
import { namedReceivers, receiversOf, wholeValue } from '#source/checks/collection-uses';
import { presentTypes } from '#source/checks/loop-scope';
import { isFunctionValue } from '#source/checks/syntax-tree';

const heldCollectionsByType = new WeakMap<typescript.Type, ReadonlyArray<HeldCollection>>();

export function passesOf(
  checker: typescript.TypeChecker,
  node: typescript.Node,
): ReadonlyArray<CollectionPass> {
  if (typescript.isClassElement(node)) {
    return memberPasses(checker, node);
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
  const given = isCalled(node) ? null : checker.getTypeAtLocation(node).getCallSignatures().at(0);
  if (given == null) {
    return [];
  }
  const expected = expectedType(checker, node);
  return (expected == null ? [] : presentTypes(expected)).flatMap((type) =>
    signaturePasses(checker, given, type.getCallSignatures().at(0)),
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
  member: typescript.ClassElement,
): ReadonlyArray<CollectionPass> {
  const { name, parent } = member;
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
  given: typescript.Signature,
  expected: typescript.Signature | undefined,
): ReadonlyArray<CollectionPass> {
  const givenDeclaration = given.getDeclaration();
  const expectedDeclaration = expected?.getDeclaration();
  if (expected == null || givenDeclaration === expectedDeclaration) {
    return [];
  }
  const results = [
    pairs(
      collectionNodesOf(checker, givenDeclaration.type),
      namedReceivers(
        collectionNodesOf(checker, expectedDeclaration?.type),
        expected.getReturnType(),
      ),
    ),
    shapePasses(checker, given.getReturnType(), () => expected.getReturnType()),
  ];
  const parameters = expectedDeclaration?.parameters ?? [];
  for (const [index, parameter] of givenDeclaration.parameters.entries()) {
    const givers = parameterCollections(checker, parameters[index]);
    results.push(pairs(givers, parameterCollections(checker, parameter)));
  }
  return results.flat();
}

function symbolReceivers(
  checker: typescript.TypeChecker,
  symbol: typescript.Symbol,
): ReadonlyArray<Receiver> {
  return namedReceivers(symbolSources(checker, symbol), checker.getTypeOfSymbol(symbol));
}

export type CollectionPass = { giver: CollectionNode; receiver: Receiver };
type HeldCollection = { givers: ReadonlyArray<CollectionNode>; property: typescript.Symbol };
