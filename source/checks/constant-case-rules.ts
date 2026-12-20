import typescript from 'typescript';
import { isNumericLiteralExpression } from '#source/checks/numeric-literals';

const CONSTANT_CASE_PATTERN = /^[A-Z][A-Z\d]*(?:_[A-Z\d]+)*$/u;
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
      const isFixed = isFixedValue(initializer);
      const isConstantCase = CONSTANT_CASE_PATTERN.test(name.text);
      if (isFixed && !isConstantCase) {
        problems.push(`${filePath} names the fixed value ${name.text} in camelCase`);
      } else if (!isFixed && isConstantCase) {
        problems.push(`${filePath} names ${name.text} in upper case, but its value is not fixed`);
      }
    }
  }
  return problems;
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
    return CONSTANT_CASE_PATTERN.test(expression.text);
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
    isFixedText(value) ||
    typescript.isRegularExpressionLiteral(value) ||
    isFixedDate(value) ||
    isFixedPattern(value) ||
    (!typescript.isIdentifier(value) && isFixedArithmetic(value))
  );
}

function isFixedPattern(expression: typescript.Expression): boolean {
  return (
    typescript.isNewExpression(expression) &&
    typescript.isIdentifier(expression.expression) &&
    expression.expression.text === 'RegExp' &&
    (expression.arguments ?? []).every((argument) => isFixedPart(argument))
  );
}

function isFixedPart(expression: typescript.Expression): boolean {
  return (
    isFixedText(expression) ||
    (typescript.isIdentifier(expression) && CONSTANT_CASE_PATTERN.test(expression.text))
  );
}

function isFixedText(expression: typescript.Expression): boolean {
  if (typescript.isStringLiteralLike(expression)) {
    return true;
  }
  if (
    typescript.isTaggedTemplateExpression(expression) &&
    typescript.isPropertyAccessExpression(expression.tag) &&
    typescript.isIdentifier(expression.tag.expression) &&
    expression.tag.expression.text === 'String' &&
    expression.tag.name.text === 'raw'
  ) {
    return isFixedText(expression.template);
  }
  return (
    typescript.isTemplateExpression(expression) &&
    expression.templateSpans.every(({ expression: part }) => isFixedPart(part))
  );
}
