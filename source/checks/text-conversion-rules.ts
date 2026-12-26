import typescript from 'typescript';
import type { ProjectScripts } from '#source/checks/project-program';
import { isTestFile, normalizedPath } from '#source/checks/file-kinds';
import { outerFunctions, sentToPage } from '#source/checks/page-functions';
import { descendants, lineNumberOf } from '#source/checks/syntax-tree';
import { holdsText } from '#source/checks/text-type';

const DATE_ADVICE =
  'which takes a day that does not exist for another one and answers a wrong text with NaN. Use calendarDateFrom or instantFrom of @rafaelss95/toolkit/parsed-date, or calendarDateOrNull or instantOrNull for a text that can be wrong';
const NUMBER_ADVICE =
  'which answers an empty text with 0 and a wrong one with NaN. Use numberFrom of @rafaelss95/toolkit/parsed-number, or numberOrNull for a text that can be wrong';
const conversionAdvices: ReadonlyMap<string, string> = new Map([
  ['Date.parse', DATE_ADVICE],
  ['Number.parseFloat', NUMBER_ADVICE],
  [
    'Number.parseInt',
    'which stops at the first wrong letter and answers the rest with NaN. Use numberFrom or hexadecimalFrom of @rafaelss95/toolkit/parsed-number, or numberOrNull or hexadecimalOrNull for a text that can be wrong',
  ],
]);
const readerPaths = ['/helpers/parsed-date.js', '/helpers/parsed-number.js'] as const;

export function textConversionProblems({
  checker,
  scripts,
}: ProjectScripts): ReadonlyArray<string> {
  const problems: string[] = [];
  const pageFunctions = functionsOfPages({ checker, scripts });
  for (const { filePath, source } of scripts) {
    if (isReader(filePath) || isTestFile(filePath)) {
      continue;
    }
    for (const node of descendants(source)) {
      const conversion = textConversion(checker, node);
      if (conversion == null || outerFunctions(node).some((entry) => pageFunctions.has(entry))) {
        continue;
      }
      problems.push(
        `${filePath}:${String(lineNumberOf(node))} reads a text with ${conversion.name}, ${conversion.advice}`,
      );
    }
  }
  return problems;
}

function declaredValue(
  checker: typescript.TypeChecker,
  name: typescript.Identifier,
): typescript.Node {
  const symbol = checker.getSymbolAtLocation(name);
  const isImported = symbol != null && (symbol.flags & typescript.SymbolFlags.Alias) !== 0;
  const declaration = (isImported ? checker.getAliasedSymbol(symbol) : symbol)?.valueDeclaration;
  return declaration != null && typescript.isVariableDeclaration(declaration)
    ? (declaration.initializer ?? name)
    : (declaration ?? name);
}

function functionNamed(checker: typescript.TypeChecker, sent: typescript.Node): typescript.Node {
  const followedNames = new Set<typescript.Node>();
  let node = sent;
  while (typescript.isIdentifier(node) && !followedNames.has(node)) {
    followedNames.add(node);
    node = declaredValue(checker, node);
  }
  return node;
}

function functionsOfPages({ checker, scripts }: ProjectScripts): ReadonlySet<typescript.Node> {
  const functions = new Set<typescript.Node>();
  for (const { source } of scripts) {
    for (const node of descendants(source)) {
      const sent = sentToPage(node);
      if (sent != null) {
        functions.add(functionNamed(checker, sent));
      }
    }
  }
  return functions;
}

function getsText(checker: typescript.TypeChecker, handler: typescript.Expression): boolean {
  const [signature] = checker.getContextualType(handler)?.getCallSignatures() ?? [];
  const [parameter] = signature?.parameters ?? [];
  return (
    parameter == null || isTextType(checker, checker.getTypeOfSymbolAtLocation(parameter, handler))
  );
}

function isNamed(node: typescript.Node, name: string): boolean {
  return typescript.isIdentifier(node) && node.text === name;
}

function isReader(filePath: string): boolean {
  return readerPaths.some((path) => normalizedPath(filePath).endsWith(path));
}

function isTextType(checker: typescript.TypeChecker, type: typescript.Type): boolean {
  const isUnknown = (type.flags & (typescript.TypeFlags.Any | typescript.TypeFlags.Unknown)) !== 0;
  return isUnknown || holdsText(checker, type);
}

function isTextWithPlus(checker: typescript.TypeChecker, node: typescript.Node): boolean {
  return (
    typescript.isPrefixUnaryExpression(node) &&
    node.operator === typescript.SyntaxKind.PlusToken &&
    mayHoldText(checker, node.operand)
  );
}

function mayHoldText(checker: typescript.TypeChecker, node: typescript.Node | null): boolean {
  if (node == null) {
    return false;
  }
  return isTextType(checker, checker.getTypeAtLocation(node));
}

function readsDate(checker: typescript.TypeChecker, node: typescript.NewExpression): boolean {
  const [value = null] = node.arguments ?? [];
  return isNamed(node.expression, 'Date') && mayHoldText(checker, value);
}

function readsNumber(checker: typescript.TypeChecker, node: typescript.CallExpression): boolean {
  const [value = null] = node.arguments;
  return (
    node.arguments.some((argument) => isNamed(argument, 'Number') && getsText(checker, argument)) ||
    (isNamed(node.expression, 'Number') && mayHoldText(checker, value))
  );
}

function textConversion(
  checker: typescript.TypeChecker,
  node: typescript.Node,
): TextConversion | null {
  if (typescript.isPropertyAccessExpression(node)) {
    const name = node.getText();
    const advice = conversionAdvices.get(name);
    return advice == null ? null : { advice, name };
  }
  if (typescript.isNewExpression(node)) {
    return readsDate(checker, node) ? { advice: DATE_ADVICE, name: 'new Date' } : null;
  }
  if (typescript.isCallExpression(node)) {
    return readsNumber(checker, node) ? { advice: NUMBER_ADVICE, name: 'Number' } : null;
  }
  return isTextWithPlus(checker, node) ? { advice: NUMBER_ADVICE, name: '+' } : null;
}

type TextConversion = { advice: string; name: string };
