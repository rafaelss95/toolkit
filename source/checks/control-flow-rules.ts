import typescript from 'typescript';
import {
  descendants,
  isExit,
  isLogical,
  statementsOf,
  withoutWrapper,
} from '#source/checks/syntax-tree';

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

export function controlFlowProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  return descendants(source).flatMap((node) =>
    nodeProblems(node).map((problem) => `${source.fileName} ${problem}`),
  );
}

function nodeProblems(node: typescript.Node): ReadonlyArray<string> {
  if (typescript.isIfStatement(node)) {
    return ifStatementProblems(node);
  }
  if (typescript.isConditionalExpression(node)) {
    const compared = enumComparedName(node.condition);
    return compared == null ? [] : [`chooses by ${compared} with a ternary instead of switch`];
  }
  return exclusiveIfProblems(statementsOf(node));
}

function comparedName(expression: typescript.Expression): string | null {
  if (
    !typescript.isBinaryExpression(expression) ||
    expression.operatorToken.kind !== typescript.SyntaxKind.EqualsEqualsEqualsToken
  ) {
    return null;
  }
  if (isComparableLiteral(expression.right)) {
    return expression.left.getText();
  }
  if (isComparableLiteral(expression.left)) {
    return expression.right.getText();
  }
  return null;
}

function enumComparedName(expression: typescript.Expression): string | null {
  const condition = withoutWrapper(expression);
  if (
    !typescript.isBinaryExpression(condition) ||
    !equalityOperators.has(condition.operatorToken.kind)
  ) {
    return null;
  }
  if (isEnumMember(condition.right)) {
    return condition.left.getText();
  }
  return isEnumMember(condition.left) ? condition.right.getText() : null;
}

function equalityChainName(statement: typescript.IfStatement): string | null {
  const names: string[] = [];
  let current: typescript.Statement | undefined = statement;
  while (current != null && typescript.isIfStatement(current)) {
    const name = comparedName(current.expression);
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

function comparedOperands(expression: typescript.Expression): ReadonlySet<string> | null {
  const condition = withoutWrapper(expression);
  if (isLogical(condition)) {
    const left = comparedOperands(condition.left);
    const right = comparedOperands(condition.right);
    if (left == null || right == null) {
      return null;
    }
    return new Set([...left].filter((name) => right.has(name)));
  }
  if (
    !typescript.isBinaryExpression(condition) ||
    !comparisonOperators.has(condition.operatorToken.kind)
  ) {
    return null;
  }
  const operands = new Set<string>();
  for (const side of [condition.left, condition.right]) {
    if (isComparableLiteral(side)) {
      continue;
    }
    operands.add(side.getText());
  }
  return operands;
}

function chainLink(statement: typescript.Statement): ChainLink | null {
  if (!typescript.isIfStatement(statement) || statement.elseStatement != null) {
    return null;
  }
  const operands = comparedOperands(statement.expression);
  if (operands == null || operands.size === 0) {
    return null;
  }
  return {
    isEquality: comparedName(statement.expression) != null,
    operands,
    thenStatement: statement.thenStatement,
  };
}

function exclusiveIfProblems(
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
      problems.push(`compares ${compared} with separate if statements, chain them with else if`);
    }
    runCount = 0;
    shared = new Set();
  };
  for (const statement of statements) {
    const link = chainLink(statement);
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

function ifStatementProblems(statement: typescript.IfStatement): ReadonlyArray<string> {
  const problems: string[] = [];
  if (isNegatedLogicalCondition(statement.expression)) {
    problems.push('negates a logical group instead of negating each condition');
  }
  if (typescript.isIfStatement(statement.parent) && statement.parent.elseStatement === statement) {
    return problems;
  }
  const compared = equalityChainName(statement);
  const enumCompared = enumComparedName(statement.expression);
  if (compared != null) {
    problems.push(`compares ${compared} with if instead of switch`);
  } else if (enumCompared != null) {
    problems.push(`branches on ${enumCompared} with if instead of switch`);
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
  const condition = withoutWrapper(expression);
  return (
    typescript.isPrefixUnaryExpression(condition) &&
    condition.operator === typescript.SyntaxKind.ExclamationToken &&
    isLogical(withoutWrapper(condition.operand))
  );
}

type ChainLink = {
  isEquality: boolean;
  operands: ReadonlySet<string>;
  thenStatement: typescript.Statement;
};
