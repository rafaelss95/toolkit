import typescript from 'typescript';
import { isTestFile } from '#source/checks/file-kinds';
import { descendants, isTopLevelVariable } from '#source/checks/syntax-tree';

const POSITION_FLAG_PATTERN = /\/[a-z]*[gy][a-z]*$/u;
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
  if (typescript.isCallExpression(parent) && parent.arguments.some((entry) => entry === node)) {
    return isTextCall(parent);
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

function isTextCall({ expression }: typescript.CallExpression): boolean {
  if (typescript.isPropertyAccessExpression(expression)) {
    return pageMethodNames.has(expression.name.text);
  }
  return typescript.isIdentifier(expression) && expression.text === 'String';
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
  return isTextCall(node)
    ? node.arguments.flatMap((entry) => (typescript.isIdentifier(entry) ? [entry.text] : []))
    : [];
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
    initializer != null &&
    typescript.isRegularExpressionLiteral(initializer) &&
    POSITION_FLAG_PATTERN.test(initializer.text);
  return keepsPlace ? [name.text] : [];
}
