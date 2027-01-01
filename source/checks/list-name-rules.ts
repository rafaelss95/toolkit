import typescript from 'typescript';
import type { ProjectScripts } from '#source/checks/project-program';
import { isPlural } from '#source/checks/plural-words';
import { descendants, lineNumberOf, withoutWrapper } from '#source/checks/syntax-tree';

const ABSENT_TYPE_FLAGS = typescript.TypeFlags.Null | typescript.TypeFlags.Undefined;
const MINIMUM_ITEM_COUNT = 2;

export function listNameProblems({ checker, scripts }: ProjectScripts): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { filePath, source } of scripts) {
    for (const node of descendants(source)) {
      const name = ownName(node);
      if (name == null || isPlural(name.text) || isPoint(node) || !isList(checker, node, name)) {
        continue;
      }
      problems.push(
        `${filePath}:${String(lineNumberOf(name))} names the list ${name.text} in the singular`,
      );
    }
  }
  return problems;
}

function isArray(checker: typescript.TypeChecker, type: typescript.Type): boolean {
  const members = (type.isUnion() ? type.types : [type]).filter(
    ({ flags }) => (flags & ABSENT_TYPE_FLAGS) === 0,
  );
  return members.length > 0 && members.every((member) => checker.isArrayType(member));
}

function isCollection(initializer: typescript.Expression): boolean {
  const list = withoutWrapper(initializer);
  return (
    typescript.isArrayLiteralExpression(list) &&
    list.elements.length >= MINIMUM_ITEM_COUNT &&
    list.elements.every((element) => isNamedItem(element))
  );
}

function isList(
  checker: typescript.TypeChecker,
  node: typescript.Node,
  name: typescript.Identifier,
): boolean {
  const isWritten =
    typescript.isVariableDeclaration(node) &&
    node.initializer != null &&
    isCollection(node.initializer);
  return isWritten || isArray(checker, checker.getTypeAtLocation(name));
}

function isNamedItem(element: typescript.Expression): boolean {
  return typescript.isStringLiteralLike(element) || typescript.isObjectLiteralExpression(element);
}

function isPoint(node: typescript.Node): boolean {
  if (!isStarted(node) || node.initializer == null || ('type' in node && node.type != null)) {
    return false;
  }
  const point = withoutWrapper(node.initializer);
  return (
    typescript.isArrayLiteralExpression(point) &&
    point.elements.length > 0 &&
    !point.elements.some((element) => isNamedItem(element) || typescript.isSpreadElement(element))
  );
}

function isDeclared(node: typescript.Node): node is NamedDeclaration {
  return (
    typescript.isParameter(node) ||
    typescript.isPropertyDeclaration(node) ||
    typescript.isPropertySignature(node) ||
    typescript.isVariableDeclaration(node)
  );
}

function isStarted(node: typescript.Node): node is StartedDeclaration {
  return !typescript.isPropertySignature(node) && (isDeclared(node) || isRenamed(node));
}

function ownName(node: typescript.Node): typescript.Identifier | null {
  const isNamedHere = isDeclared(node) || isRenamed(node);
  return isNamedHere && typescript.isIdentifier(node.name) ? node.name : null;
}

function isRenamed(node: typescript.Node): node is typescript.BindingElement {
  return (
    typescript.isBindingElement(node) &&
    (node.propertyName != null || typescript.isArrayBindingPattern(node.parent))
  );
}

type NamedDeclaration =
  | typescript.ParameterDeclaration
  | typescript.PropertyDeclaration
  | typescript.PropertySignature
  | typescript.VariableDeclaration;

type StartedDeclaration =
  | typescript.BindingElement
  | typescript.ParameterDeclaration
  | typescript.PropertyDeclaration
  | typescript.VariableDeclaration;
