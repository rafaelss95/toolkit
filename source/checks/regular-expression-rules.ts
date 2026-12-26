import typescript from 'typescript';
import { isTestFile } from '#source/checks/file-kinds';
import { outerFunctions, sentToPage } from '#source/checks/page-functions';
import { descendants, isNamedVariable, isTopLevelVariable } from '#source/checks/syntax-tree';

const POSITION_FLAG_PATTERN = /[gy]/u;
const positionMethodNames = new Set(['exec', 'test']);

export function regularExpressionProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const { fileName: filePath } = source;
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
    typescript.isRegularExpressionLiteral(node) && isInsideFunction(node, sentNames)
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

function isSentAsText(node: typescript.Node, sentNames: ReadonlySet<string>): boolean {
  const { parent } = node;
  if (typescript.isCallExpression(parent)) {
    return sentToPage(parent) === node;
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

function sentFunctionNames(node: typescript.Node): ReadonlyArray<string> {
  const sent = sentToPage(node);
  return sent != null && typescript.isIdentifier(sent) ? [sent.text] : [];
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
  if (!isNamedVariable(node) || !isTopLevelVariable(node)) {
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
