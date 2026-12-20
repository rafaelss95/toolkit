import typescript from 'typescript';
import { isExit } from '#source/checks/syntax-tree';

const abbreviatedLimitWords = new Set<string>(['max', 'min']);
const MINIMUM_SPREAD_COUNT = 2;
const comparatorMethodNames = new Set<string>(['sort', 'toSorted']);
const comparatorParameterNames = ['one', 'other'] as const;
const IDENTIFIER_PATTERN = /^[A-Za-z_$][\w$]*$/u;
const iterationMethodNames = new Set<string>(['filter', 'flatMap', 'map']);
const reduceMethodNames = new Set<string>(['reduce', 'reduceRight']);
const thirdPartyOptionNames = new Set<string>(['maxDiffPixels', 'maxTouchPoints']);
const WORD_PATTERN = /[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+/gu;

export function conventionProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const visit = (node: typescript.Node): void => {
    problems.push(...nodeProblems(filePath, source, node));
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function annotatedListProblems(
  filePath: string,
  node: typescript.VariableDeclaration,
): ReadonlyArray<string> {
  if (node.type == null || node.initializer == null || !isReadonlyArrayType(node.type)) {
    return [];
  }
  const initializer = unwrapped(node.initializer);
  if (!typescript.isArrayLiteralExpression(initializer) || initializer.elements.length === 0) {
    return [];
  }
  return [`${filePath} annotates the literal list ${node.name.getText()}, use as const`];
}

function callProblems(
  filePath: string,
  source: typescript.SourceFile,
  node: typescript.CallExpression,
): ReadonlyArray<string> {
  if (!typescript.isPropertyAccessExpression(node.expression)) {
    return [];
  }
  const methodName = node.expression.name.text;
  const [callback] = node.arguments;
  const parameterNames = callback == null ? [] : callbackParameterNames(callback);
  const problems: string[] = [];
  const isComparator =
    comparatorMethodNames.has(methodName) &&
    parameterNames.length === comparatorParameterNames.length;
  if (isComparator && parameterNames.join(',') !== comparatorParameterNames.join(',')) {
    problems.push(
      `${filePath} names the comparator parameters ${parameterNames.join(' and ')} instead of one and other`,
    );
  }
  const [firstParameter] = parameterNames;
  if (
    reduceMethodNames.has(methodName) &&
    firstParameter != null &&
    firstParameter !== 'accumulator'
  ) {
    problems.push(
      `${filePath} names the reduce accumulator ${firstParameter} instead of accumulator`,
    );
  }
  const receiver = node.expression.expression;
  if (
    iterationMethodNames.has(methodName) &&
    typescript.isCallExpression(receiver) &&
    typescript.isPropertyAccessExpression(receiver.expression) &&
    iterationMethodNames.has(receiver.expression.name.text)
  ) {
    problems.push(
      `${filePath} chains ${methodName} after ${receiver.expression.name.text} at line ${String(lineNumber(source, node))}, fuse them into one pass`,
    );
  }
  return problems;
}

function callbackParameterNames(callback: typescript.Expression): ReadonlyArray<string> {
  if (!typescript.isArrowFunction(callback) && !typescript.isFunctionExpression(callback)) {
    return [];
  }
  const names: string[] = [];
  for (const parameter of callback.parameters) {
    names.push(parameter.name.getText());
  }
  return names;
}

function declaredName(node: typescript.Node): string | null {
  if (
    (typescript.isBindingElement(node) ||
      typescript.isEnumMember(node) ||
      typescript.isFunctionDeclaration(node) ||
      typescript.isMethodDeclaration(node) ||
      typescript.isParameter(node) ||
      typescript.isPropertyAssignment(node) ||
      typescript.isPropertyDeclaration(node) ||
      typescript.isPropertySignature(node) ||
      typescript.isTypeAliasDeclaration(node) ||
      typescript.isVariableDeclaration(node)) &&
    node.name != null &&
    typescript.isIdentifier(node.name)
  ) {
    return node.name.text;
  }
  return null;
}

function hasModifier(node: typescript.HasModifiers, kind: typescript.SyntaxKind): boolean {
  return typescript.getModifiers(node)?.some((modifier) => modifier.kind === kind) === true;
}

function isAssignmentTarget(node: typescript.Node): boolean {
  const { parent } = node;
  return (
    typescript.isBinaryExpression(parent) &&
    parent.left === node &&
    parent.operatorToken.kind === typescript.SyntaxKind.EqualsToken
  );
}

function isEmptyString(node: typescript.Expression): boolean {
  return typescript.isStringLiteralLike(node) && node.text.length === 0;
}

function isEqualityOperator(kind: typescript.SyntaxKind): boolean {
  return (
    kind === typescript.SyntaxKind.EqualsEqualsEqualsToken ||
    kind === typescript.SyntaxKind.EqualsEqualsToken ||
    kind === typescript.SyntaxKind.ExclamationEqualsEqualsToken ||
    kind === typescript.SyntaxKind.ExclamationEqualsToken
  );
}

function isLoop(node: typescript.Node): node is typescript.IterationStatement {
  return (
    typescript.isDoStatement(node) ||
    typescript.isForInStatement(node) ||
    typescript.isForOfStatement(node) ||
    typescript.isForStatement(node) ||
    typescript.isWhileStatement(node)
  );
}

function isReadonlyArrayType(type: typescript.TypeNode): boolean {
  if (typescript.isTypeReferenceNode(type)) {
    return type.typeName.getText() === 'ReadonlyArray';
  }
  return (
    typescript.isTypeOperatorNode(type) &&
    type.operator === typescript.SyntaxKind.ReadonlyKeyword &&
    typescript.isArrayTypeNode(type.type)
  );
}

function lineNumber(source: typescript.SourceFile, node: typescript.Node): number {
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
}

function loopProblems(
  filePath: string,
  source: typescript.SourceFile,
  node: typescript.IterationStatement,
): ReadonlyArray<string> {
  const { statement } = node;
  const [onlyStatement] = typescript.isBlock(statement) ? statement.statements : [statement];
  const isSingleStatement = !typescript.isBlock(statement) || statement.statements.length === 1;
  if (
    !isSingleStatement ||
    onlyStatement == null ||
    !typescript.isIfStatement(onlyStatement) ||
    onlyStatement.elseStatement != null ||
    isExit(onlyStatement.thenStatement)
  ) {
    return [];
  }
  return [
    `${filePath} wraps the loop body at line ${String(lineNumber(source, node))} in an if, skip the iteration with continue`,
  ];
}

function nameProblems(filePath: string, node: typescript.Node): ReadonlyArray<string> {
  const name = declaredName(node);
  if (name == null || thirdPartyOptionNames.has(name)) {
    return [];
  }
  for (const [word] of name.matchAll(WORD_PATTERN)) {
    if (abbreviatedLimitWords.has(word.toLowerCase())) {
      return [`${filePath} names ${name} with ${word.toLowerCase()} instead of maximum or minimum`];
    }
  }
  return [];
}

function nodeProblems(
  filePath: string,
  source: typescript.SourceFile,
  node: typescript.Node,
): ReadonlyArray<string> {
  const problems = [...nameProblems(filePath, node)];
  if (isLoop(node)) {
    problems.push(...loopProblems(filePath, source, node));
  }
  if (typescript.isVariableDeclaration(node)) {
    problems.push(...annotatedListProblems(filePath, node));
  }
  if (typescript.isCallExpression(node)) {
    problems.push(...callProblems(filePath, source, node));
  }
  if (typescript.isSwitchStatement(node)) {
    problems.push(...switchProblems(filePath, source, node));
  }
  return [
    problems,
    declarationShapeProblems(filePath, source, node),
    expressionShapeProblems(filePath, source, node),
  ].flat();
}

function declarationShapeProblems(
  filePath: string,
  source: typescript.SourceFile,
  node: typescript.Node,
): ReadonlyArray<string> {
  const problems: string[] = [];
  if (
    typescript.isPropertyDeclaration(node) &&
    hasModifier(node, typescript.SyntaxKind.StaticKeyword) &&
    hasModifier(node, typescript.SyntaxKind.ReadonlyKeyword) &&
    !hasModifier(node, typescript.SyntaxKind.PrivateKeyword) &&
    !hasModifier(node, typescript.SyntaxKind.ProtectedKeyword) &&
    !typescript.isPrivateIdentifier(node.name)
  ) {
    problems.push(
      `${filePath} exposes the static readonly field ${node.name.getText()}, keep it private behind a method`,
    );
  }
  const typeParameters =
    typescript.isFunctionLike(node) ||
    typescript.isTypeAliasDeclaration(node) ||
    typescript.isClassLike(node)
      ? (node.typeParameters ?? [])
      : [];
  const [typeParameter] = typeParameters;
  if (typeParameters.length === 1 && typeParameter?.name.text !== 'T') {
    problems.push(
      `${filePath} names a single type parameter at line ${String(lineNumber(source, node))} instead of T`,
    );
  }
  return problems;
}

function expressionShapeProblems(
  filePath: string,
  source: typescript.SourceFile,
  node: typescript.Node,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const line = String(lineNumber(source, node));
  if (
    typescript.isArrayLiteralExpression(node) &&
    node.elements.filter((element) => typescript.isSpreadElement(element)).length >=
      MINIMUM_SPREAD_COUNT
  ) {
    problems.push(`${filePath} spreads two or more arrays at line ${line}, use flat()`);
  }
  if (
    typescript.isElementAccessExpression(node) &&
    typescript.isNumericLiteral(node.argumentExpression) &&
    !isAssignmentTarget(node)
  ) {
    problems.push(`${filePath} reads ${node.getText(source)} at line ${line}, use destructuring`);
  }
  if (
    typescript.isElementAccessExpression(node) &&
    typescript.isStringLiteralLike(node.argumentExpression) &&
    IDENTIFIER_PATTERN.test(node.argumentExpression.text)
  ) {
    problems.push(`${filePath} reads ${node.getText(source)} at line ${line}, use dot notation`);
  }
  if (
    typescript.isBinaryExpression(node) &&
    isEqualityOperator(node.operatorToken.kind) &&
    (isEmptyString(node.left) || isEmptyString(node.right))
  ) {
    problems.push(`${filePath} compares with an empty string at line ${line}, use .length === 0`);
  }
  return problems;
}

function switchProblems(
  filePath: string,
  source: typescript.SourceFile,
  node: typescript.SwitchStatement,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const line = String(lineNumber(source, node));
  const labels: string[] = [];
  for (const clause of node.caseBlock.clauses) {
    if (typescript.isDefaultClause(clause)) {
      problems.push(`${filePath} has a default case in the switch at line ${line}`);
      continue;
    }
    const { expression } = clause;
    labels.push(
      typescript.isStringLiteral(expression) ? expression.text : expression.getText(source),
    );
  }
  if (labels.some((label, index) => index > 0 && (labels[index - 1] ?? '') > label)) {
    problems.push(`${filePath} does not sort the cases of the switch at line ${line}`);
  }
  return problems;
}

function unwrapped(expression: typescript.Expression): typescript.Expression {
  let current = expression;
  while (typescript.isAsExpression(current) || typescript.isSatisfiesExpression(current)) {
    ({ expression: current } = current);
  }
  return current;
}
