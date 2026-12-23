import typescript from 'typescript';
import { descendants } from '#source/checks/syntax-tree';

const LIST_TYPE_NAME = 'Array';
const mutatingMethodNames = new Set<string>([
  'copyWithin',
  'fill',
  'pop',
  'push',
  'reverse',
  'shift',
  'sort',
  'splice',
  'unshift',
]);

export function listParameterProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    if (!typescript.isFunctionLike(node) || !('body' in node) || node.body == null) {
      continue;
    }
    problems.push(...parameterProblems(filePath, node.parameters, node.body));
  }
  return problems;
}

function changesList(body: typescript.Node, name: string): boolean {
  return descendants(body).some(
    (node) => typescript.isIdentifier(node) && node.text === name && isChange(node),
  );
}

function isAssigned(node: typescript.Node): boolean {
  const { parent } = node;
  return (
    typescript.isBinaryExpression(parent) &&
    parent.left === node &&
    parent.operatorToken.kind >= typescript.SyntaxKind.FirstAssignment &&
    parent.operatorToken.kind <= typescript.SyntaxKind.LastAssignment
  );
}

function isChange(node: typescript.Identifier): boolean {
  const { parent } = node;
  if (typescript.isCallExpression(parent) || typescript.isNewExpression(parent)) {
    return parent.arguments?.includes(node) === true;
  }
  if (typescript.isElementAccessExpression(parent)) {
    return isAssigned(parent);
  }
  return (
    typescript.isPropertyAccessExpression(parent) &&
    parent.expression === node &&
    (mutatingMethodNames.has(parent.name.text) || isAssigned(parent))
  );
}

function isMutableList(type: typescript.TypeNode | undefined): boolean {
  return (
    type != null &&
    (typescript.isArrayTypeNode(type) ||
      (typescript.isTypeReferenceNode(type) && type.typeName.getText() === LIST_TYPE_NAME))
  );
}

function parameterProblems(
  filePath: string,
  parameters: ReadonlyArray<typescript.ParameterDeclaration>,
  body: typescript.Node,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { name, type } of parameters) {
    if (!isMutableList(type) || !typescript.isIdentifier(name) || changesList(body, name.text)) {
      continue;
    }
    problems.push(
      `${filePath} takes the list ${name.text} as ${type?.getText() ?? ''}, use ReadonlyArray`,
    );
  }
  return problems;
}
