import typescript from 'typescript';
import { isTestFile } from '#source/checks/file-kinds';
import { descendants, isTopLevelVariable } from '#source/checks/syntax-tree';

const POSITION_FLAG_PATTERN = /[gy]/u;
const pageMethodNames = new Set([
  '$$eval',
  '$eval',
  'addInitScript',
  'evaluate',
  'evaluateAll',
  'evaluateHandle',
  'waitForFunction',
]);
const positionMethodNames = new Set(['exec', 'test']);

export function regularExpressionProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const nodes = descendants(source);
  return [
    isTestFile(filePath) ? [] : innerExpressionProblems(filePath, nodes),
    positionProblems(filePath, nodes),
  ].flat();
}

function innerExpressionProblems(
  filePath: string,
  nodes: ReadonlyArray<typescript.Node>,
): ReadonlyArray<string> {
  const sentNames = new Set(nodes.flatMap((node) => sentFunctionNames(node)));
  return nodes.flatMap((node) =>
    isRegularExpression(node) && isInsideFunction(node, sentNames)
      ? [
          `${filePath} writes the regular expression ${node.getText()} inside a function, name it in a const at the top level`,
        ]
      : [],
  );
}

function isInsideFunction(node: typescript.Node, sentNames: ReadonlySet<string>): boolean {
  const functions = outerFunctions(node);
  return functions.length > 0 && !functions.some((entry) => isSentAsText(entry, sentNames));
}

function outerFunctions(node: typescript.Node): ReadonlyArray<typescript.Node> {
  const functions: typescript.Node[] = [];
  let { parent } = node;
  while (!typescript.isSourceFile(parent)) {
    if (typescript.isFunctionLike(parent)) {
      functions.push(parent);
    }
    ({ parent } = parent);
  }
  return functions;
}

function isRegularExpression(node: typescript.Node): boolean {
  if (typescript.isRegularExpressionLiteral(node)) {
    return true;
  }
  if (!typescript.isCallExpression(node) && !typescript.isNewExpression(node)) {
    return false;
  }
  const hasFixedText = (node.arguments ?? []).every((argument) =>
    typescript.isStringLiteralLike(argument),
  );
  return hasFixedText && node.expression.getText() === 'RegExp';
}

function isSentAsText(node: typescript.Node, sentNames: ReadonlySet<string>): boolean {
  const { parent } = node;
  if (typescript.isCallExpression(parent)) {
    return sentArgument(parent) === node;
  }
  if (typescript.isFunctionDeclaration(node)) {
    return node.name != null && sentNames.has(node.name.text);
  }
  return (
    typescript.isVariableDeclaration(parent) &&
    typescript.isIdentifier(parent.name) &&
    sentNames.has(parent.name.text)
  );
}

function sentArgument(call: typescript.CallExpression): typescript.Expression | null {
  const { expression } = call;
  const [first = null, second = null] = call.arguments;
  if (typescript.isIdentifier(expression)) {
    return expression.text === 'String' ? first : null;
  }
  if (
    !typescript.isPropertyAccessExpression(expression) ||
    !pageMethodNames.has(expression.name.text)
  ) {
    return null;
  }
  return expression.name.text.startsWith('$') ? second : first;
}

function sentFunctionNames(node: typescript.Node): ReadonlyArray<string> {
  if (!typescript.isCallExpression(node)) {
    return [];
  }
  const { expression } = node;
  if (
    typescript.isPropertyAccessExpression(expression) &&
    expression.name.text === 'toString' &&
    typescript.isIdentifier(expression.expression)
  ) {
    return [expression.expression.text];
  }
  const argument = sentArgument(node);
  return argument != null && typescript.isIdentifier(argument) ? [argument.text] : [];
}

function positionProblems(
  filePath: string,
  nodes: ReadonlyArray<typescript.Node>,
): ReadonlyArray<string> {
  const names = new Set(nodes.flatMap((node) => positionPatternNames(node)));
  return nodes.flatMap((node) => {
    if (
      !typescript.isPropertyAccessExpression(node) ||
      !typescript.isIdentifier(node.expression) ||
      !names.has(node.expression.text) ||
      !positionMethodNames.has(node.name.text)
    ) {
      return [];
    }
    return [
      `${filePath} calls ${node.name.text} on ${node.expression.text}, which keeps the place of its last match, remove its g or y flag`,
    ];
  });
}

function positionPatternNames(node: typescript.Node): ReadonlyArray<string> {
  if (
    !typescript.isVariableDeclaration(node) ||
    !typescript.isIdentifier(node.name) ||
    !isTopLevelVariable(node)
  ) {
    return [];
  }
  const { initializer, name } = node;
  const keepsPlace =
    initializer != null && POSITION_FLAG_PATTERN.test(expressionFlags(initializer) ?? '');
  return keepsPlace ? [name.text] : [];
}

function expressionFlags(node: typescript.Expression): string | null {
  if (typescript.isRegularExpressionLiteral(node)) {
    return node.text.slice(node.text.lastIndexOf('/'));
  }
  if (!typescript.isCallExpression(node) && !typescript.isNewExpression(node)) {
    return null;
  }
  const [, flags] = node.arguments ?? [];
  const hasFlags = node.expression.getText() === 'RegExp' && flags != null;
  return hasFlags && typescript.isStringLiteralLike(flags) ? flags.text : null;
}
