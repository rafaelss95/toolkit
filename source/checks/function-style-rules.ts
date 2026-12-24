import typescript from 'typescript';
import { frameworkFunctionNames } from '#source/checks/framework-names';
import {
  descendants,
  isFunctionValue,
  isNamedVariable,
  isTopLevelVariable,
  withoutWrapper,
} from '#source/checks/syntax-tree';

export function functionStyleProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    const topLevelName = topLevelConstantName(node);
    if (topLevelName != null) {
      problems.push(
        `${source.fileName} keeps the top level function ${topLevelName} in a const, write it with function`,
      );
    }
    const innerName = innerFunctionName(node);
    if (innerName != null) {
      problems.push(
        `${source.fileName} writes the inner function ${innerName} with function, keep an arrow function in a const`,
      );
    }
  }
  return problems;
}

function innerFunctionName(node: typescript.Node): string | null {
  const isInner = typescript.isFunctionDeclaration(node) && !typescript.isSourceFile(node.parent);
  return isInner && !needsFunctionKeyword(node) ? (node.name?.text ?? null) : null;
}

function isFunction(initializer: typescript.Expression | undefined): boolean {
  const value = initializer == null ? null : withoutWrapper(initializer);
  return value != null && isFunctionValue(value);
}

function needsFunctionKeyword(declaration: typescript.FunctionDeclaration): boolean {
  const isAssertion =
    declaration.type != null &&
    typescript.isTypePredicateNode(declaration.type) &&
    declaration.type.assertsModifier != null;
  const isOverload = declaration.body == null || hasOverload(declaration);
  return (
    isAssertion || isOverload || declaration.asteriskToken != null || readsOwnContext(declaration)
  );
}

function hasOverload({ name, parent }: typescript.FunctionDeclaration): boolean {
  let hasSignature = false;
  typescript.forEachChild(parent, (sibling) => {
    hasSignature ||=
      typescript.isFunctionDeclaration(sibling) &&
      sibling.body == null &&
      sibling.name?.text === name?.text;
  });
  return hasSignature;
}

function readsOwnContext(declaration: typescript.FunctionDeclaration): boolean {
  const hasThisParameter = declaration.parameters.some(
    ({ name }) => typescript.isIdentifier(name) && name.text === 'this',
  );
  return hasThisParameter || ownNodes(declaration).some((node) => isContext(node));
}

function isContext(node: typescript.Node): boolean {
  if (node.kind === typescript.SyntaxKind.ThisKeyword) {
    return true;
  }
  const isPropertyName =
    (typescript.isPropertyAccessExpression(node.parent) ||
      typescript.isPropertyAssignment(node.parent)) &&
    node.parent.name === node;
  return typescript.isIdentifier(node) && node.text === 'arguments' && !isPropertyName;
}

function ownNodes(node: typescript.Node): ReadonlyArray<typescript.Node> {
  const nodes: typescript.Node[] = [];
  typescript.forEachChild(node, (child) => {
    nodes.push(child, ...(hasOwnContext(child) ? outerNodes(child) : ownNodes(child)));
  });
  return nodes;
}

function outerNodes(node: typescript.Node): ReadonlyArray<typescript.Node> {
  const nodes: typescript.Node[] = [];
  typescript.forEachChild(node, (child) => {
    const isOutside =
      typescript.isComputedPropertyName(child) ||
      typescript.isDecorator(child) ||
      typescript.isHeritageClause(child);
    if (isOutside) {
      nodes.push(...ownNodes(child));
    }
    if (typescript.isClassElement(child) || typescript.isParameter(child)) {
      nodes.push(...outerNodes(child));
    }
  });
  return nodes;
}

function hasOwnContext(node: typescript.Node): boolean {
  return (
    typescript.isClassLike(node) ||
    (typescript.isFunctionLike(node) && !typescript.isArrowFunction(node))
  );
}

function topLevelConstantName(node: typescript.Node): string | null {
  if (!isNamedVariable(node)) {
    return null;
  }
  const isOwnName = !frameworkFunctionNames.has(node.name.text);
  return isOwnName && isFunction(node.initializer) && isTopLevelVariable(node)
    ? node.name.text
    : null;
}
