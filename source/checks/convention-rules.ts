import typescript from 'typescript';
import { isExit } from '#source/checks/syntax-tree';

const abbreviatedLimitWords = new Set<string>(['max', 'min']);
const MINIMUM_SPREAD_COUNT = 2;
const comparatorMethodNames = new Set<string>(['sort', 'toSorted']);
const comparatorParameterNames = ['one', 'other'] as const;
const IDENTIFIER_PATTERN = /^[A-Za-z_$][\w$]*$/u;
const iterationMethodNames = new Set<string>(['filter', 'flatMap', 'map']);
const reduceMethodNames = new Set<string>(['reduce', 'reduceRight']);
const thirdPartyOptionNames = new Set<string>([
  'maxBuffer',
  'maxDiffPixelRatio',
  'maxDiffPixels',
  'maxTouchPoints',
]);
const loopChecks = [
  typescript.isDoStatement,
  typescript.isForInStatement,
  typescript.isForOfStatement,
  typescript.isForStatement,
  typescript.isWhileStatement,
] as const;
const namedNodeChecks = [
  typescript.isBindingElement,
  typescript.isEnumMember,
  typescript.isFunctionDeclaration,
  typescript.isMethodDeclaration,
  typescript.isParameter,
  typescript.isPropertyAssignment,
  typescript.isPropertyDeclaration,
  typescript.isPropertySignature,
  typescript.isTypeAliasDeclaration,
  typescript.isVariableDeclaration,
] as const;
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
  return [
    callbackNameProblems(filePath, methodName, parameterNames),
    chainProblems(filePath, source, node.expression),
  ].flat();
}

function callbackNameProblems(
  filePath: string,
  methodName: string,
  parameterNames: ReadonlyArray<string>,
): ReadonlyArray<string> {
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
  return problems;
}

function chainProblems(
  filePath: string,
  source: typescript.SourceFile,
  call: typescript.PropertyAccessExpression,
): ReadonlyArray<string> {
  const methodName = call.name.text;
  const receiver = call.expression;
  if (
    iterationMethodNames.has(methodName) &&
    typescript.isCallExpression(receiver) &&
    typescript.isPropertyAccessExpression(receiver.expression) &&
    iterationMethodNames.has(receiver.expression.name.text)
  ) {
    return [
      `${filePath} chains ${methodName} after ${receiver.expression.name.text} at line ${String(lineNumber(source, call))}, fuse them into one pass`,
    ];
  }
  return [];
}

function callbackParameterNames(passed: typescript.Expression): ReadonlyArray<string> {
  if (!typescript.isArrowFunction(passed) && !typescript.isFunctionExpression(passed)) {
    return [];
  }
  const names: string[] = [];
  for (const parameter of passed.parameters) {
    names.push(parameter.name.getText());
  }
  return names;
}

function declaredName(node: typescript.Node): string | null {
  if (!isNamedNode(node)) {
    return null;
  }
  const { name } = node;
  return name != null && typescript.isIdentifier(name) ? name.text : null;
}

function elementAccessProblems(
  filePath: string,
  source: typescript.SourceFile,
  node: typescript.Node,
): ReadonlyArray<string> {
  if (!typescript.isElementAccessExpression(node)) {
    return [];
  }
  const place = `${filePath} reads ${node.getText(source)} at line ${String(lineNumber(source, node))}`;
  const { argumentExpression } = node;
  if (typescript.isNumericLiteral(argumentExpression) && !isAssignmentTarget(node)) {
    return [`${place}, use destructuring`];
  }
  if (
    typescript.isStringLiteralLike(argumentExpression) &&
    IDENTIFIER_PATTERN.test(argumentExpression.text)
  ) {
    return [`${place}, use dot notation`];
  }
  return [];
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

function isExposedStaticField(node: typescript.PropertyDeclaration): boolean {
  const isStaticReadonly =
    hasModifier(node, typescript.SyntaxKind.StaticKeyword) &&
    hasModifier(node, typescript.SyntaxKind.ReadonlyKeyword);
  const isHidden =
    hasModifier(node, typescript.SyntaxKind.PrivateKeyword) ||
    hasModifier(node, typescript.SyntaxKind.ProtectedKeyword) ||
    typescript.isPrivateIdentifier(node.name);
  return isStaticReadonly && !isHidden;
}

function isLoop(node: typescript.Node): node is typescript.IterationStatement {
  return loopChecks.some((isKind) => isKind(node));
}

function isNamedNode(node: typescript.Node): node is NamedNode {
  return namedNodeChecks.some((isKind) => isKind(node));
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
  const onlyStatement = singleStatement(node.statement);
  if (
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
  if (typescript.isPropertyDeclaration(node) && isExposedStaticField(node)) {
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
  const line = String(lineNumber(source, node));
  const problems = [...elementAccessProblems(filePath, source, node)];
  if (
    typescript.isArrayLiteralExpression(node) &&
    node.elements.filter((element) => typescript.isSpreadElement(element)).length >=
      MINIMUM_SPREAD_COUNT
  ) {
    problems.push(`${filePath} spreads two or more arrays at line ${line}, use flat()`);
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

function singleStatement(statement: typescript.Statement): typescript.Statement | null {
  if (!typescript.isBlock(statement)) {
    return statement;
  }
  const [onlyStatement = null] = statement.statements;
  return statement.statements.length === 1 ? onlyStatement : null;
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

type NamedNode =
  | typescript.BindingElement
  | typescript.EnumMember
  | typescript.FunctionDeclaration
  | typescript.MethodDeclaration
  | typescript.ParameterDeclaration
  | typescript.PropertyAssignment
  | typescript.PropertyDeclaration
  | typescript.PropertySignature
  | typescript.TypeAliasDeclaration
  | typescript.VariableDeclaration;
