import typescript from 'typescript';

export function isNumericLiteralExpression(expression: typescript.Expression | undefined): boolean {
  if (expression == null) {
    return false;
  }
  if (typescript.isNumericLiteral(expression)) {
    return true;
  }
  return (
    typescript.isPrefixUnaryExpression(expression) &&
    expression.operator === typescript.SyntaxKind.MinusToken &&
    typescript.isNumericLiteral(expression.operand)
  );
}
