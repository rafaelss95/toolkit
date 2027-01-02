import typescript from 'typescript';
import { nameWords } from '#source/checks/name-words';
import { isSorted } from '#source/checks/sorted-texts';
import {
  descendants,
  isConst,
  isExit,
  lineNumberOf,
  withoutWrapper,
} from '#source/checks/syntax-tree';

const abbreviatedLimitWords = new Set<string>(['max', 'min']);
const MINIMUM_SPREAD_COUNT = 2;
const IDENTIFIER_PATTERN = /^[A-Za-z_$][\w$]*$/u;
const iterationMethodNames = new Set<string>(['filter', 'flatMap', 'map']);
const TEXT_METHOD_NAME = 'toString';
const thirdPartyOptionNames = new Set<string>([
  'maxBuffer',
  'maxDiffPixelRatio',
  'maxDiffPixels',
  'maxTouchPoints',
  'minShareCount',
]);
const declarationKinds = new Set([
  typescript.SyntaxKind.BindingElement,
  typescript.SyntaxKind.EnumMember,
  typescript.SyntaxKind.FunctionDeclaration,
  typescript.SyntaxKind.MethodDeclaration,
  typescript.SyntaxKind.Parameter,
  typescript.SyntaxKind.PropertyAssignment,
  typescript.SyntaxKind.PropertyDeclaration,
  typescript.SyntaxKind.PropertySignature,
  typescript.SyntaxKind.TypeAliasDeclaration,
  typescript.SyntaxKind.VariableDeclaration,
]);

export function conventionProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  return descendants(source).flatMap((node) =>
    nodeProblems(node).map((problem) => `${source.fileName} ${problem}`),
  );
}

function annotatedListProblems(node: typescript.VariableDeclaration): ReadonlyArray<string> {
  if (node.type == null || node.initializer == null || !isReadonlyArrayType(node.type)) {
    return [];
  }
  if (!isConst(node)) {
    return [];
  }
  const initializer = withoutWrapper(node.initializer);
  if (!typescript.isArrayLiteralExpression(initializer) || initializer.elements.length === 0) {
    return [];
  }
  return [`annotates the literal list ${node.name.getText()}, use as const`];
}

function callProblems(node: typescript.CallExpression): ReadonlyArray<string> {
  if (!typescript.isPropertyAccessExpression(node.expression)) {
    return [];
  }
  return node.expression.name.text === TEXT_METHOD_NAME && node.arguments.length === 0
    ? [
        `converts ${node.expression.expression.getText()} with toString() at line ${String(lineNumberOf(node.expression.name))}, use String()`,
      ]
    : chainProblems(node.expression);
}

function chainProblems(call: typescript.PropertyAccessExpression): ReadonlyArray<string> {
  const methodName = call.name.text;
  const receiver = call.expression;
  if (
    iterationMethodNames.has(methodName) &&
    typescript.isCallExpression(receiver) &&
    typescript.isPropertyAccessExpression(receiver.expression) &&
    iterationMethodNames.has(receiver.expression.name.text)
  ) {
    return [
      `chains ${methodName} after ${receiver.expression.name.text} at line ${String(lineNumberOf(call))}, fuse them into one pass`,
    ];
  }
  return [];
}

function elementAccessProblems(node: typescript.ElementAccessExpression): ReadonlyArray<string> {
  const place = `reads ${node.getText()} at line ${String(lineNumberOf(node))}`;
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

function hiddenMemberProblems(node: typescript.Node): ReadonlyArray<string> {
  if (!typescript.isClassElement(node) && !typescript.isParameter(node)) {
    return [];
  }
  const { Private, Protected } = typescript.ModifierFlags;
  return (typescript.getCombinedModifierFlags(node) & (Private | Protected)) === 0
    ? []
    : [
        `hides a member with a keyword at line ${String(lineNumberOf(node))}, start its name with #`,
      ];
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
    kind === typescript.SyntaxKind.ExclamationEqualsEqualsToken
  );
}

function isExposedStaticField(node: typescript.PropertyDeclaration): boolean {
  const { Private, Protected, Readonly, Static } = typescript.ModifierFlags;
  const flags =
    typescript.getCombinedModifierFlags(node) & (Private | Protected | Readonly | Static);
  return flags === (Readonly | Static) && !typescript.isPrivateIdentifier(node.name);
}

function isReadonlyArrayType(type: typescript.TypeNode): boolean {
  return typescript.isTypeReferenceNode(type) && type.typeName.getText() === 'ReadonlyArray';
}

function loopProblems(node: typescript.IterationStatement): ReadonlyArray<string> {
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
    `wraps the loop body at line ${String(lineNumberOf(node))} in an if, skip the iteration with continue`,
  ];
}

function nameProblems(node: typescript.Identifier): ReadonlyArray<string> {
  const { parent, text } = node;
  const isDeclared = declarationKinds.has(parent.kind) && 'name' in parent && parent.name === node;
  if (!isDeclared || thirdPartyOptionNames.has(text)) {
    return [];
  }
  const limitWord = nameWords(text).find((word) => abbreviatedLimitWords.has(word));
  return limitWord == null ? [] : [`names ${text} with ${limitWord} instead of maximum or minimum`];
}

function nodeProblems(node: typescript.Node): ReadonlyArray<string> {
  if (typescript.isIdentifier(node)) {
    return nameProblems(node);
  }
  if (typescript.isIterationStatement(node, false)) {
    return loopProblems(node);
  }
  if (typescript.isVariableDeclaration(node)) {
    return annotatedListProblems(node);
  }
  if (typescript.isCallExpression(node)) {
    return callProblems(node);
  }
  if (typescript.isSwitchStatement(node)) {
    return switchProblems(node);
  }
  if (typescript.isElementAccessExpression(node)) {
    return elementAccessProblems(node);
  }
  return [
    declarationShapeProblems(node),
    expressionShapeProblems(node),
    hiddenMemberProblems(node),
  ].flat();
}

function declarationShapeProblems(node: typescript.Node): ReadonlyArray<string> {
  const problems: string[] = [];
  if (typescript.isPropertyDeclaration(node) && isExposedStaticField(node)) {
    problems.push(
      `exposes the static readonly field ${node.name.getText()}, keep it private behind a method`,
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
      `names a single type parameter at line ${String(lineNumberOf(node))} instead of T`,
    );
  }
  return problems;
}

function expressionShapeProblems(node: typescript.Node): ReadonlyArray<string> {
  const line = String(lineNumberOf(node));
  const problems: string[] = [];
  if (
    typescript.isArrayLiteralExpression(node) &&
    node.elements.filter((element) => typescript.isSpreadElement(element)).length >=
      MINIMUM_SPREAD_COUNT
  ) {
    problems.push(`spreads two or more arrays at line ${line}, use flat()`);
  }
  if (
    typescript.isBinaryExpression(node) &&
    isEqualityOperator(node.operatorToken.kind) &&
    (isEmptyString(node.left) || isEmptyString(node.right))
  ) {
    problems.push(`compares with an empty string at line ${line}, use .length === 0`);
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

function switchProblems(node: typescript.SwitchStatement): ReadonlyArray<string> {
  const problems: string[] = [];
  const line = String(lineNumberOf(node));
  const labels: string[] = [];
  for (const clause of node.caseBlock.clauses) {
    if (typescript.isDefaultClause(clause)) {
      problems.push(`has a default case in the switch at line ${line}`);
      continue;
    }
    const { expression } = clause;
    labels.push(typescript.isStringLiteral(expression) ? expression.text : expression.getText());
  }
  if (!isSorted(labels)) {
    problems.push(`does not sort the cases of the switch at line ${line}`);
  }
  return problems;
}
