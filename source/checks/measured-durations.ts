import typescript from 'typescript';
import { descendants } from '#source/checks/syntax-tree';

const arithmeticKinds = new Set<typescript.SyntaxKind>([
  typescript.SyntaxKind.AsteriskToken,
  typescript.SyntaxKind.GreaterThanEqualsToken,
  typescript.SyntaxKind.GreaterThanToken,
  typescript.SyntaxKind.LessThanEqualsToken,
  typescript.SyntaxKind.LessThanToken,
  typescript.SyntaxKind.MinusToken,
  typescript.SyntaxKind.PlusToken,
  typescript.SyntaxKind.SlashToken,
]);
const CLOCK_PATTERN = /^(?:Date\.now|performance\.now|process\.hrtime(?:\.bigint)?)\(\)$/u;
const ELAPSED_CLOCK_PATTERN = /^process\.hrtime\([^)]/u;
const EXPECT_PATTERN = /^expect(?:\.soft)?$/u;
const FAKE_CLOCK_PATTERN = /\buseFakeTimers\b|\bsetSystemTime\b|\.clock\./u;
const NUMBER_FUNCTION_PATTERN = /^(?:Math\.\w+|Number)$/u;
const PAGE_FUNCTION_ENDING = '.evaluate';
const wrapperKinds = new Set<typescript.SyntaxKind>([
  typescript.SyntaxKind.AwaitExpression,
  typescript.SyntaxKind.ElementAccessExpression,
  typescript.SyntaxKind.ParenthesizedExpression,
  typescript.SyntaxKind.SpreadElement,
]);

export function measuredExpectations(
  source: typescript.SourceFile,
): ReadonlyArray<typescript.Node> {
  if (FAKE_CLOCK_PATTERN.test(source.text)) {
    return [];
  }
  return descendants(source).filter((node) => {
    if (!typescript.isCallExpression(node) || !EXPECT_PATTERN.test(node.expression.getText())) {
      return false;
    }
    const [value] = node.arguments;
    return value != null && isDuration(value, new Set());
  });
}

function declarationOf(name: typescript.Identifier): typescript.Node | null {
  let scope: typescript.Node = name;
  while (!typescript.isSourceFile(scope)) {
    scope = scope.parent;
    const found = declarationsIn(scope).find((node) => node.name?.getText() === name.text);
    if (found != null) {
      return found;
    }
  }
  return null;
}

function declarationsIn(scope: typescript.Node): ReadonlyArray<NamedDeclaration> {
  if (typescript.isFunctionLike(scope)) {
    return scope.parameters;
  }
  if (!typescript.isBlock(scope) && !typescript.isSourceFile(scope)) {
    return [];
  }
  return scope.statements.flatMap((statement): ReadonlyArray<NamedDeclaration> => {
    if (typescript.isVariableStatement(statement)) {
      return statement.declarationList.declarations;
    }
    return typescript.isFunctionDeclaration(statement) ? [statement] : [];
  });
}

function hasDuration(
  nodes: ReadonlyArray<typescript.Node>,
  visited: Set<typescript.Node>,
): boolean {
  return nodes.some((node) => isDuration(node, visited));
}

function isClock(node: typescript.Node): boolean {
  const declaration = typescript.isIdentifier(node) ? declarationOf(node) : null;
  const value =
    declaration != null && typescript.isVariableDeclaration(declaration)
      ? declaration.initializer
      : node;
  return value != null && CLOCK_PATTERN.test(value.getText());
}

function isDuration(node: typescript.Node, visited: Set<typescript.Node>): boolean {
  if (visited.has(node)) {
    return false;
  }
  visited.add(node);
  if (typescript.isBinaryExpression(node)) {
    return isDurationSum(node, visited);
  }
  if (typescript.isCallExpression(node)) {
    return isDurationCall(node, visited);
  }
  if (typescript.isIdentifier(node)) {
    const declaration = declarationOf(node);
    return declaration != null && isDurationDeclaration(declaration, visited);
  }
  return (
    wrapperKinds.has(node.kind) &&
    typescript.forEachChild(node, (child) => isDuration(child, visited)) === true
  );
}

function isDurationCall(node: typescript.CallExpression, visited: Set<typescript.Node>): boolean {
  const name = node.expression.getText();
  if (NUMBER_FUNCTION_PATTERN.test(name)) {
    return hasDuration(node.arguments, visited);
  }
  if (name.endsWith(PAGE_FUNCTION_ENDING)) {
    return node.arguments.some((parameter) => returnsDuration(parameter, visited));
  }
  return (
    ELAPSED_CLOCK_PATTERN.test(node.getText()) ||
    (typescript.isIdentifier(node.expression) && isDuration(node.expression, visited))
  );
}

function isDurationDeclaration(
  declaration: typescript.Node,
  visited: Set<typescript.Node>,
): boolean {
  if (!typescript.isVariableDeclaration(declaration)) {
    return returnsDuration(declaration, visited);
  }
  const { initializer, name, parent } = declaration;
  if (initializer != null && typescript.isArrowFunction(initializer)) {
    return returnsDuration(initializer, visited);
  }
  const pushName = `${name.getText()}.push`;
  const pushed = descendants(parent.parent.parent).flatMap((node) =>
    typescript.isCallExpression(node) && node.expression.getText() === pushName
      ? node.arguments
      : [],
  );
  return hasDuration(initializer == null ? pushed : [[initializer], pushed].flat(), visited);
}

function isDurationSum(
  { left, operatorToken, right }: typescript.BinaryExpression,
  visited: Set<typescript.Node>,
): boolean {
  if (!arithmeticKinds.has(operatorToken.kind)) {
    return false;
  }
  const isDifference = operatorToken.kind === typescript.SyntaxKind.MinusToken;
  return (isDifference && isClock(left) && isClock(right)) || hasDuration([left, right], visited);
}

function returnsDuration(node: typescript.Node, visited: Set<typescript.Node>): boolean {
  const isFunction = typescript.isArrowFunction(node) || typescript.isFunctionDeclaration(node);
  if (!isFunction || node.body == null) {
    return false;
  }
  if (!typescript.isBlock(node.body)) {
    return isDuration(node.body, visited);
  }
  return hasDuration(returnedValues(node.body), visited);
}

function returnedValues(node: typescript.Node): ReadonlyArray<typescript.Node> {
  const values: typescript.Node[] = [];
  typescript.forEachChild(node, (child) => {
    if (typescript.isFunctionLike(child)) {
      return;
    }
    if (typescript.isReturnStatement(child) && child.expression != null) {
      values.push(child.expression);
    }
    values.push(...returnedValues(child));
  });
  return values;
}

type NamedDeclaration =
  | typescript.FunctionDeclaration
  | typescript.ParameterDeclaration
  | typescript.VariableDeclaration;
