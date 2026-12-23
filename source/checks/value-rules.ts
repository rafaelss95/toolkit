import typescript from 'typescript';

const CONST_DECLARATION_PATTERN = /^\s*(?:export\s+)?const\s/u;

export function constGapProblems(filePath: string, text: string): ReadonlyArray<string> {
  let isPreviousConst = false;
  let isGapOpen = false;
  for (const line of text.split('\n')) {
    if (line.trim().length === 0) {
      isGapOpen = isPreviousConst;
      continue;
    }
    const isConst = CONST_DECLARATION_PATTERN.test(line);
    if (isGapOpen && isConst) {
      return [`${filePath} has a blank line between const declarations`];
    }
    isGapOpen = false;
    isPreviousConst = isConst;
  }
  return [];
}

export function valueProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const visit = (node: typescript.Node): void => {
    if (typescript.isReturnStatement(node) && isUndefined(node.expression)) {
      problems.push(`${filePath} returns undefined where null is required`);
    }
    if (assignsUndefined(node)) {
      problems.push(`${filePath} assigns undefined where null is required`);
    }
    if (typescript.isTypeLiteralNode(node) && !typescript.isTypeAliasDeclaration(node.parent)) {
      problems.push(`${filePath} uses an inline object type where a named type is required`);
    }
    if (typescript.isBinaryExpression(node) && isStrictUndefinedComparison(node)) {
      problems.push(
        `${filePath} compares to undefined with a strict equality operator, use == null or != null instead`,
      );
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function assignsUndefined(node: typescript.Node): boolean {
  if (typescript.isBinaryExpression(node)) {
    return node.operatorToken.kind === typescript.SyntaxKind.EqualsToken && isUndefined(node.right);
  }
  if (typescript.isVariableDeclaration(node) || typescript.isPropertyAssignment(node)) {
    return isUndefined(node.initializer);
  }
  return false;
}

function isStrictUndefinedComparison(node: typescript.BinaryExpression): boolean {
  const operator = node.operatorToken.kind;
  if (
    operator !== typescript.SyntaxKind.EqualsEqualsEqualsToken &&
    operator !== typescript.SyntaxKind.ExclamationEqualsEqualsToken
  ) {
    return false;
  }
  return isUndefined(node.left) || isUndefined(node.right);
}

function isUndefined(node: typescript.Node | undefined): boolean {
  return node != null && typescript.isIdentifier(node) && node.text === 'undefined';
}
