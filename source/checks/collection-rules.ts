import typescript from 'typescript';
import type { CollectionPass } from '#source/checks/collection-passes';
import type { CollectionNode } from '#source/checks/collection-types';
import type { ProjectScripts } from '#source/checks/project-program';
import { passesOf } from '#source/checks/collection-passes';
import { collectionNodesOf, readonlyText } from '#source/checks/collection-types';
import { descendants, isConst, lineNumberOf, withoutWrapper } from '#source/checks/syntax-tree';

export function collectionProblems({ checker, scripts }: ProjectScripts): ReadonlyArray<string> {
  const nodes = scripts.flatMap(({ source }) => descendants(source));
  const filePaths = new Map(scripts.map(({ filePath, source }) => [source, filePath]));
  const collections = new Set<CollectionNode>(
    nodes.flatMap((node) => writtenCollections(checker, node)),
  );
  const changed = changedCollections(
    nodes.flatMap((node) => passesOf(checker, node)),
    collections,
  );
  return [...collections].flatMap((node) => {
    const filePath = filePaths.get(node.getSourceFile());
    return filePath == null || changed.has(node)
      ? []
      : `${filePath}:${String(lineNumberOf(node))} writes ${node.getText()} for a collection that nothing changes, ${adviceOf(node)}`;
  });
}

function adviceOf(node: CollectionNode): string {
  const { parent } = node;
  const isLiteral =
    typescript.isVariableDeclaration(parent) &&
    isConst(parent) &&
    parent.initializer != null &&
    isFilledList(parent.initializer);
  return isLiteral ? 'use as const instead of the type' : `use ${readonlyText(node)}`;
}

function changedCollections(
  passes: ReadonlyArray<CollectionPass>,
  collections: ReadonlySet<CollectionNode>,
): ReadonlySet<CollectionNode> {
  const changed = new Set<CollectionNode>();
  for (const { giver, receiver } of passes) {
    if (receiver != null && collections.has(receiver)) {
      continue;
    }
    changed.add(giver);
  }
  const passesByReceiver = Map.groupBy(passes, ({ receiver }) => receiver);
  for (const collection of changed) {
    for (const { giver } of passesByReceiver.get(collection) ?? []) {
      changed.add(giver);
    }
  }
  return changed;
}

function isFilledList(initializer: typescript.Expression): boolean {
  const list = withoutWrapper(initializer);
  return typescript.isArrayLiteralExpression(list) && list.elements.length > 0;
}

function writtenCollections(
  checker: typescript.TypeChecker,
  node: typescript.Node,
): ReadonlyArray<CollectionNode> {
  return isFieldOrVariable(node) || typescript.isFunctionLike(node)
    ? collectionNodesOf(checker, node.type)
    : [];
}

function isFieldOrVariable(node: typescript.Node): node is FieldOrVariable {
  return (
    typescript.isParameter(node) ||
    typescript.isPropertyDeclaration(node) ||
    typescript.isPropertySignature(node) ||
    typescript.isVariableDeclaration(node)
  );
}

type FieldOrVariable =
  | typescript.ParameterDeclaration
  | typescript.PropertyDeclaration
  | typescript.PropertySignature
  | typescript.VariableDeclaration;
