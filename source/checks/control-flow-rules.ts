import typescript from 'typescript';
import { isExit } from '#source/checks/syntax-tree';

const builtinNamespaces = new Set<string>(['Math', 'Node', 'Number', 'Symbol']);
const ENUM_MEMBER_PATTERN = /^[A-Z][A-Z\d_]*$/u;
const ENUM_NAME_PATTERN = /^[A-Z][A-Za-z]*$/u;
const equalityOperators = new Set([
  typescript.SyntaxKind.EqualsEqualsEqualsToken,
  typescript.SyntaxKind.ExclamationEqualsEqualsToken,
]);
const MINIMUM_CHAIN_LENGTH = 2;
const comparisonOperators = new Set([
  typescript.SyntaxKind.EqualsEqualsEqualsToken,
  typescript.SyntaxKind.ExclamationEqualsEqualsToken,
  typescript.SyntaxKind.GreaterThanEqualsToken,
  typescript.SyntaxKind.GreaterThanToken,
  typescript.SyntaxKind.LessThanEqualsToken,
  typescript.SyntaxKind.LessThanToken,
]);
const logicalOperators = new Set([
  typescript.SyntaxKind.AmpersandAmpersandToken,
  typescript.SyntaxKind.BarBarToken,
]);

export function controlFlowProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const visit = (node: typescript.Node): void => {
    if (typescript.isIfStatement(node)) {
      problems.push(...ifStatementProblems(filePath, source, node));
    }
    if (typescript.isConditionalExpression(node)) {
      const compared = enumComparedName(node.condition, source);
      if (compared != null) {
        problems.push(`${filePath} chooses by ${compared} with a ternary instead of switch`);
      }
    }
    if (
      typescript.isBlock(node) ||
      typescript.isCaseClause(node) ||
      typescript.isModuleBlock(node) ||
      typescript.isSourceFile(node)
    ) {
      problems.push(...exclusiveIfProblems(filePath, source, node.statements));
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function comparedName(
  expression: typescript.Expression,
  source: typescript.SourceFile,
): string | null {
  if (
    !typescript.isBinaryExpression(expression) ||
    expression.operatorToken.kind !== typescript.SyntaxKind.EqualsEqualsEqualsToken
  ) {
    return null;
  }
  if (isComparableLiteral(expression.right)) {
    return expression.left.getText(source);
  }
  if (isComparableLiteral(expression.left)) {
    return expression.right.getText(source);
  }
  return null;
}

function enumComparedName(
  expression: typescript.Expression,
  source: typescript.SourceFile,
): string | null {
  const condition = unwrapped(expression);
  if (
    !typescript.isBinaryExpression(condition) ||
    !equalityOperators.has(condition.operatorToken.kind)
  ) {
    return null;
  }
  if (isEnumMember(condition.right)) {
    return condition.left.getText(source);
  }
  return isEnumMember(condition.left) ? condition.right.getText(source) : null;
}

function equalityChainName(
  statement: typescript.IfStatement,
  source: typescript.SourceFile,
): string | null {
  const names: string[] = [];
  let current: typescript.Statement | undefined = statement;
  while (current != null && typescript.isIfStatement(current)) {
    const name = comparedName(current.expression, source);
    const [firstName = name] = names;
    if (name == null || firstName !== name) {
      return null;
    }
    names.push(name);
    current = current.elseStatement;
  }
  const [comparedValue = null] = names;
  return names.length < MINIMUM_CHAIN_LENGTH ? null : comparedValue;
}

function comparedOperands(
  expression: typescript.Expression,
  source: typescript.SourceFile,
): ReadonlySet<string> | null {
  const condition = unwrapped(expression);
  if (!typescript.isBinaryExpression(condition)) {
    return null;
  }
  const operator = condition.operatorToken.kind;
  if (logicalOperators.has(operator)) {
    const left = comparedOperands(condition.left, source);
    const right = comparedOperands(condition.right, source);
    if (left == null || right == null) {
      return null;
    }
    return new Set([...left].filter((name) => right.has(name)));
  }
  if (!comparisonOperators.has(operator)) {
    return null;
  }
  const operands = new Set<string>();
  for (const side of [condition.left, condition.right]) {
    if (isComparableLiteral(side)) {
      continue;
    }
    operands.add(side.getText(source));
  }
  return operands;
}

function chainLink(
  statement: typescript.Statement,
  source: typescript.SourceFile,
): ChainLink | null {
  if (!typescript.isIfStatement(statement) || statement.elseStatement != null) {
    return null;
  }
  const operands = comparedOperands(statement.expression, source);
  if (operands == null || operands.size === 0) {
    return null;
  }
  return {
    isEquality: comparedName(statement.expression, source) != null,
    operands,
    thenStatement: statement.thenStatement,
  };
}

function exclusiveIfProblems(
  filePath: string,
  source: typescript.SourceFile,
  statements: ReadonlyArray<typescript.Statement>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  let runCount = 0;
  let shared: ReadonlySet<string> = new Set();
  let isEqualityRun = false;
  let hasExitBefore = false;
  const flush = (): void => {
    const [compared] = shared;
    if (runCount >= MINIMUM_CHAIN_LENGTH && compared != null) {
      problems.push(
        `${filePath} compares ${compared} with separate if statements, chain them with else if`,
      );
    }
    runCount = 0;
    shared = new Set();
  };
  for (const statement of statements) {
    const link = chainLink(statement, source);
    if (link == null) {
      flush();
      continue;
    }
    const { isEquality, operands, thenStatement } = link;
    const common = new Set([...shared].filter((name) => operands.has(name)));
    const isExclusive = hasExitBefore || (isEqualityRun && isEquality);
    if (runCount > 0 && common.size > 0 && isExclusive) {
      shared = common;
      runCount += 1;
      isEqualityRun &&= isEquality;
    } else {
      flush();
      shared = operands;
      runCount = 1;
      isEqualityRun = isEquality;
    }
    hasExitBefore = isExit(thenStatement);
  }
  flush();
  return problems;
}

function ifStatementProblems(
  filePath: string,
  source: typescript.SourceFile,
  statement: typescript.IfStatement,
): ReadonlyArray<string> {
  const problems: string[] = [];
  if (isNegatedLogicalCondition(statement.expression)) {
    problems.push(`${filePath} negates a logical group instead of negating each condition`);
  }
  const isChainLink =
    typescript.isIfStatement(statement.parent) && statement.parent.elseStatement === statement;
  const isChainStart =
    statement.elseStatement != null && !typescript.isIfStatement(statement.parent);
  const compared = isChainStart ? equalityChainName(statement, source) : null;
  const enumCompared = isChainLink ? null : enumComparedName(statement.expression, source);
  if (compared != null) {
    problems.push(`${filePath} compares ${compared} with if instead of switch`);
  } else if (enumCompared != null) {
    problems.push(`${filePath} branches on ${enumCompared} with if instead of switch`);
  }
  return problems;
}

function isComparableLiteral(expression: typescript.Expression): boolean {
  return (
    typescript.isStringLiteral(expression) ||
    typescript.isNumericLiteral(expression) ||
    isEnumMember(expression)
  );
}

function isEnumMember(expression: typescript.Expression): boolean {
  return (
    typescript.isPropertyAccessExpression(expression) &&
    typescript.isIdentifier(expression.expression) &&
    isEnumName(expression.expression.text) &&
    ENUM_MEMBER_PATTERN.test(expression.name.text)
  );
}

function isEnumName(name: string): boolean {
  return !builtinNamespaces.has(name) && ENUM_NAME_PATTERN.test(name);
}

function isNegatedLogicalCondition(expression: typescript.Expression): boolean {
  const condition = unwrapped(expression);
  if (
    !typescript.isPrefixUnaryExpression(condition) ||
    condition.operator !== typescript.SyntaxKind.ExclamationToken
  ) {
    return false;
  }
  const operand = unwrapped(condition.operand);
  return (
    typescript.isBinaryExpression(operand) &&
    (operand.operatorToken.kind === typescript.SyntaxKind.AmpersandAmpersandToken ||
      operand.operatorToken.kind === typescript.SyntaxKind.BarBarToken)
  );
}

function unwrapped(expression: typescript.Expression): typescript.Expression {
  let current = expression;
  while (typescript.isParenthesizedExpression(current)) {
    current = current.expression;
  }
  return current;
}

type ChainLink = {
  isEquality: boolean;
  operands: ReadonlySet<string>;
  thenStatement: typescript.Statement;
};
