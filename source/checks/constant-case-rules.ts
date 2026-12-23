import typescript from 'typescript';
import { isNumericLiteralExpression } from '#source/checks/numeric-literals';

const UPPER_CASE_PATTERN = /^[A-Z][A-Z\d]*(?:_[A-Z\d]+)*$/u;
const frameworkExportNames = new Set<string>(['DELETE', 'GET', 'PATCH', 'POST', 'PUT']);
const fixedNamespaceNames = new Set<string>(['Math', 'Number']);

export function constantCaseProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const statement of source.statements) {
    if (
      !typescript.isVariableStatement(statement) ||
      (statement.declarationList.flags & typescript.NodeFlags.Const) === 0
    ) {
      continue;
    }
    for (const { initializer, name } of statement.declarationList.declarations) {
      if (!typescript.isIdentifier(name) || frameworkExportNames.has(name.text)) {
        continue;
      }
      problems.push(...nameProblems(filePath, name.text, initializer));
    }
  }
  return problems;
}

function nameProblems(
  filePath: string,
  name: string,
  initializer: typescript.Expression | undefined,
): ReadonlyArray<string> {
  const isFixed = isFixedValue(initializer);
  const isUpperCase = UPPER_CASE_PATTERN.test(name);
  if (isFixed && !isUpperCase) {
    return [`${filePath} names the number, date, or pattern ${name} in camelCase`];
  }
  if (!isFixed && isUpperCase) {
    return [`${filePath} names ${name} in upper case, which is for numbers, dates, and patterns`];
  }
  return [];
}

function isFixedDate(expression: typescript.Expression): boolean {
  if (
    !typescript.isNewExpression(expression) ||
    !typescript.isIdentifier(expression.expression) ||
    expression.expression.text !== 'Date'
  ) {
    return false;
  }
  const [argument, ...rest] = expression.arguments ?? [];
  return argument != null && rest.length === 0 && typescript.isStringLiteral(argument);
}

function isFixedArithmetic(expression: typescript.Expression): boolean {
  if (typescript.isParenthesizedExpression(expression)) {
    return isFixedArithmetic(expression.expression);
  }
  if (typescript.isBinaryExpression(expression)) {
    return isFixedArithmetic(expression.left) && isFixedArithmetic(expression.right);
  }
  if (typescript.isPrefixUnaryExpression(expression)) {
    return isFixedArithmetic(expression.operand);
  }
  if (typescript.isCallExpression(expression)) {
    return (
      isFixedNamespaceMember(expression.expression) &&
      expression.arguments.every((argument) => isFixedArithmetic(argument))
    );
  }
  if (typescript.isIdentifier(expression)) {
    return UPPER_CASE_PATTERN.test(expression.text);
  }
  if (typescript.isPropertyAccessExpression(expression)) {
    return isFixedNamespaceMember(expression);
  }
  return isNumericLiteralExpression(expression);
}

function isFixedNamespaceMember(expression: typescript.Expression): boolean {
  return (
    typescript.isPropertyAccessExpression(expression) &&
    typescript.isIdentifier(expression.expression) &&
    fixedNamespaceNames.has(expression.expression.text)
  );
}

function isFixedValue(expression: typescript.Expression | undefined): boolean {
  if (expression == null) {
    return false;
  }
  const value =
    typescript.isAsExpression(expression) || typescript.isSatisfiesExpression(expression)
      ? expression.expression
      : expression;
  return (
    isFixedDate(value) ||
    isPattern(value) ||
    (!typescript.isIdentifier(value) && isFixedArithmetic(value))
  );
}

function isPattern(expression: typescript.Expression): boolean {
  return (
    typescript.isRegularExpressionLiteral(expression) ||
    (typescript.isNewExpression(expression) &&
      typescript.isIdentifier(expression.expression) &&
      expression.expression.text === 'RegExp')
  );
}
