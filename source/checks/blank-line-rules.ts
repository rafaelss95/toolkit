import typescript from 'typescript';
import type { ScriptSection } from '#source/checks/astro-sections';
import { isPackageJsonFile } from '#source/checks/file-kinds';
import { isFormatterChecked } from '#source/checks/formatter-scripts';
import { parsedSource, scriptTexts } from '#source/checks/syntax-tree';

const TEST_GROUP_PATTERN = /^(?:\w+\.)*describe(?:\.\w+)*$/u;

export function blankLineAfterImportProblems(
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  return scriptTexts(filePath, text).flatMap((script) => importGapProblems(filePath, script));
}

export function blankLineBetweenMemberProblems(
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  return scriptTexts(filePath, text).flatMap((script) => memberGapProblems(filePath, script));
}

export function blankLineInsideFunctionProblems(
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  return scriptTexts(filePath, text).flatMap((script) =>
    interiorBlankLineIndexes(script).map(
      (lineIndex) =>
        `${filePath} has a blank line inside a function at line ${String(lineIndex + 1)}`,
    ),
  );
}

export function formatterBlankLineProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isPackageJsonFile(filePath)) {
    return [];
  }
  if (isFormatterChecked(text, 'strip-function-blank-lines.ts')) {
    return [];
  }
  return [`${filePath} does not check blank lines inside functions`];
}

export function stripBlankLinesInsideFunctions(filePath: string, text: string): string {
  let stripped = text;
  for (const script of scriptTexts(filePath, text).toReversed()) {
    const blankLineIndexes = new Set(interiorBlankLineIndexes(script));
    const kept = script.text
      .split('\n')
      .filter((line, lineIndex) => line.trim().length > 0 || !blankLineIndexes.has(lineIndex));
    stripped = `${stripped.slice(0, script.start)}${kept.join('\n')}${stripped.slice(script.end)}`;
  }
  return stripped;
}

function functionBlock(node: typescript.Node): typescript.Block | null {
  if (!typescript.isFunctionLike(node) || !('body' in node)) {
    return null;
  }
  const { body } = node;
  if (body == null || !typescript.isBlock(body)) {
    return null;
  }
  return body;
}

function hasBlankLineBetween(
  source: typescript.SourceFile,
  previous: typescript.Node,
  next: typescript.Node,
): boolean {
  const lines = source.text.split('\n');
  const endLineIndex = source.getLineAndCharacterOfPosition(previous.end).line;
  const startLineIndex = source.getLineAndCharacterOfPosition(next.getStart(source)).line;
  for (let lineIndex = endLineIndex + 1; lineIndex < startLineIndex; lineIndex += 1) {
    if ((lines[lineIndex] ?? '').trim().length === 0) {
      return true;
    }
  }
  return false;
}

function importGapProblems(filePath: string, script: ScriptSection): ReadonlyArray<string> {
  const source = parsedSource(filePath, script.text, script.kind);
  const lastImport = lastLeadingImport(source.statements);
  if (lastImport == null) {
    return [];
  }
  const endLineIndex = source.getLineAndCharacterOfPosition(lastImport.end).line;
  const nextLine = script.text.split('\n')[endLineIndex + 1];
  if (nextLine == null || nextLine.trim().length === 0) {
    return [];
  }
  return [`${filePath} must keep a blank line after the import block`];
}

function interiorBlankLineIndexes(script: ScriptSection): ReadonlyArray<number> {
  const source = parsedSource('snippet.ts', script.text, script.kind);
  const lines = script.text.split('\n');
  const lineStarts = source.getLineStarts();
  const spans = literalSpans(source);
  const lineIndexes = new Set<number>();
  const groupBodies = new Set<typescript.Node>();
  const visit = (node: typescript.Node): void => {
    for (const argument of groupCallbacks(source, node)) {
      groupBodies.add(argument);
    }
    const body = functionBlock(node);
    if (body != null && !groupBodies.has(node)) {
      const startLineIndex = source.getLineAndCharacterOfPosition(body.getStart(source)).line;
      const endLineIndex = source.getLineAndCharacterOfPosition(body.getEnd() - 1).line;
      for (let lineIndex = startLineIndex + 1; lineIndex < endLineIndex; lineIndex += 1) {
        const isBlank = (lines[lineIndex] ?? '').trim().length === 0;
        if (isBlank && !isInsideSpan(lineStarts[lineIndex] ?? 0, spans)) {
          lineIndexes.add(lineIndex);
        }
      }
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return [...lineIndexes];
}

function groupCallbacks(
  source: typescript.SourceFile,
  node: typescript.Node,
): ReadonlyArray<typescript.Node> {
  if (
    !typescript.isCallExpression(node) ||
    !TEST_GROUP_PATTERN.test(node.expression.getText(source))
  ) {
    return [];
  }
  return node.arguments.filter((argument) => typescript.isFunctionLike(argument));
}

function isImport(statement: typescript.Statement): boolean {
  return (
    typescript.isImportDeclaration(statement) || typescript.isImportEqualsDeclaration(statement)
  );
}

function isInsideSpan(offset: number, spans: ReadonlyArray<TextSpan>): boolean {
  return spans.some((span) => offset >= span.start && offset < span.end);
}

function lastLeadingImport(
  statements: ReadonlyArray<typescript.Statement>,
): typescript.Statement | null {
  let lastImport: typescript.Statement | null = null;
  for (const statement of statements) {
    if (isImport(statement)) {
      lastImport = statement;
      continue;
    }
    if (lastImport != null) {
      break;
    }
  }
  return lastImport;
}

function literalSpans(source: typescript.SourceFile): ReadonlyArray<TextSpan> {
  const spans: TextSpan[] = [];
  const visit = (node: typescript.Node): void => {
    if (
      typescript.isStringLiteral(node) ||
      typescript.isTemplateExpression(node) ||
      node.kind === typescript.SyntaxKind.FirstTemplateToken
    ) {
      spans.push({ end: node.getEnd(), start: node.getStart(source) });
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return spans;
}

function memberGapProblems(filePath: string, script: ScriptSection): ReadonlyArray<string> {
  const source = parsedSource(filePath, script.text, script.kind);
  const problems: string[] = [];
  const visit = (node: typescript.Node): void => {
    if (typescript.isSourceFile(node) || typescript.isModuleBlock(node)) {
      problems.push(...functionGapProblems(filePath, source, node.statements));
    }
    if (typescript.isObjectLiteralExpression(node)) {
      problems.push(...methodGapProblems(filePath, source, node.properties));
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function functionGapProblems(
  filePath: string,
  source: typescript.SourceFile,
  statements: ReadonlyArray<typescript.Statement>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  let previous: typescript.FunctionDeclaration | null = null;
  for (const statement of statements) {
    if (!typescript.isFunctionDeclaration(statement)) {
      previous = null;
      continue;
    }
    if (previous != null && !hasBlankLineBetween(source, previous, statement)) {
      problems.push(
        `${filePath} must keep a blank line between ${previous.name?.text ?? 'function'} and ${statement.name?.text ?? 'function'}`,
      );
    }
    previous = statement;
  }
  return problems;
}

function methodGapProblems(
  filePath: string,
  source: typescript.SourceFile,
  properties: ReadonlyArray<typescript.ObjectLiteralElementLike>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  let previous: typescript.MethodDeclaration | null = null;
  for (const property of properties) {
    if (!typescript.isMethodDeclaration(property)) {
      previous = null;
      continue;
    }
    if (previous != null && !hasBlankLineBetween(source, previous, property)) {
      problems.push(`${filePath} must keep a blank line between object methods`);
    }
    previous = property;
  }
  return problems;
}

type TextSpan = { end: number; start: number };
