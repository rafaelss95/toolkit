import typescript from 'typescript';
import type { ScriptSection } from '#source/checks/astro-sections';
import { isPackageJsonFile } from '#source/checks/file-kinds';
import { isFormatterChecked } from '#source/checks/formatter-scripts';
import { descendants, parsedSource, scriptTexts } from '#source/checks/syntax-tree';

const TEST_GROUP_PATTERN = /^(?:\w+\.)*(?:describe|suite)(?:\.\w+)*$/u;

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
        `${filePath} has a blank line inside a function at line ${String(fileLineNumber(text, script, lineIndex))}`,
    ),
  );
}

export function constGapProblems(filePath: string, text: string): ReadonlyArray<string> {
  return scriptTexts(filePath, text).flatMap((script) =>
    constGapLineIndexes(script).map(
      (lineIndex) =>
        `${filePath} has a blank line between const declarations at line ${String(fileLineNumber(text, script, lineIndex))}`,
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

export function stripBlankLines(filePath: string, text: string): string {
  let stripped = text;
  for (const script of scriptTexts(filePath, text).toReversed()) {
    const blankLineIndexes = new Set(
      [constGapLineIndexes(script), interiorBlankLineIndexes(script)].flat(),
    );
    const kept = script.text
      .split('\n')
      .filter((line, lineIndex) => line.trim().length > 0 || !blankLineIndexes.has(lineIndex));
    stripped = `${stripped.slice(0, script.start)}${kept.join('\n')}${stripped.slice(script.end)}`;
  }
  return stripped;
}

function constGapLineIndexes(script: ScriptSection): ReadonlyArray<number> {
  const source = parsedSource('snippet.ts', script.text, script.kind);
  return descendants(source).flatMap((node) =>
    'statements' in node ? gapLineIndexes(source, childStatements(node)) : [],
  );
}

function childStatements(node: typescript.Node): ReadonlyArray<typescript.Node> {
  const statements: typescript.Node[] = [];
  typescript.forEachChild(node, (child) => {
    statements.push(child);
  });
  return statements;
}

function gapLineIndexes(
  source: typescript.SourceFile,
  statements: ReadonlyArray<typescript.Node>,
): ReadonlyArray<number> {
  return statements.flatMap((statement, index) => {
    const previous = statements[index - 1];
    if (previous == null || !isConst(previous) || !isConst(statement)) {
      return [];
    }
    return blankLineIndexesBetween(source, previous, statement);
  });
}

function blankLineIndexesBetween(
  source: typescript.SourceFile,
  previous: typescript.Node,
  next: typescript.Node,
): ReadonlyArray<number> {
  const firstLineIndex = source.getLineAndCharacterOfPosition(previous.end).line + 1;
  const nextLineIndex = source.getLineAndCharacterOfPosition(next.getStart(source)).line;
  const lineIndexes: number[] = [];
  for (const [offset, line] of source.text
    .split('\n')
    .slice(firstLineIndex, nextLineIndex)
    .entries()) {
    if (line.trim().length > 0) {
      return [];
    }
    lineIndexes.push(firstLineIndex + offset);
  }
  return lineIndexes;
}

function isConst(statement: typescript.Node): boolean {
  return (
    typescript.isVariableStatement(statement) &&
    (statement.declarationList.flags & typescript.NodeFlags.Const) !== 0
  );
}

function fileLineNumber(text: string, script: ScriptSection, lineIndex: number): number {
  return text.slice(0, script.start).split('\n').length + lineIndex;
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

function functionBodies(source: typescript.SourceFile): ReadonlyArray<FunctionBody> {
  const bodies: FunctionBody[] = [];
  const groupBodies = new Set<typescript.Node>();
  const visit = (node: typescript.Node): void => {
    for (const callback of groupCallbacks(source, node)) {
      groupBodies.add(callback);
    }
    const body = functionBlock(node);
    if (body != null) {
      bodies.push({
        endLineIndex: source.getLineAndCharacterOfPosition(body.getEnd() - 1).line,
        isGroup: groupBodies.has(node),
        startLineIndex: source.getLineAndCharacterOfPosition(body.getStart(source)).line,
      });
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return bodies;
}

function groupCallbacks(
  source: typescript.SourceFile,
  node: typescript.Node,
): ReadonlyArray<typescript.Node> {
  if (!typescript.isCallExpression(node)) {
    return [];
  }
  let callee = node.expression;
  while (typescript.isCallExpression(callee) || typescript.isTaggedTemplateExpression(callee)) {
    callee = typescript.isCallExpression(callee) ? callee.expression : callee.tag;
  }
  if (!TEST_GROUP_PATTERN.test(callee.getText(source))) {
    return [];
  }
  return node.arguments.filter((argument) => typescript.isFunctionLike(argument));
}

function innermostBody(
  bodies: ReadonlyArray<FunctionBody>,
  lineIndex: number,
): FunctionBody | null {
  let innermost: FunctionBody | null = null;
  for (const body of bodies) {
    if (lineIndex <= body.startLineIndex || lineIndex >= body.endLineIndex) {
      continue;
    }
    if (innermost == null || body.startLineIndex >= innermost.startLineIndex) {
      innermost = body;
    }
  }
  return innermost;
}

function interiorBlankLineIndexes(script: ScriptSection): ReadonlyArray<number> {
  const source = parsedSource('snippet.ts', script.text, script.kind);
  const lineStarts = source.getLineStarts();
  const spans = literalSpans(source);
  const bodies = functionBodies(source);
  const lineIndexes: number[] = [];
  for (const [lineIndex, line] of script.text.split('\n').entries()) {
    if (line.trim().length > 0 || isInsideSpan(lineStarts[lineIndex] ?? 0, spans)) {
      continue;
    }
    const owner = innermostBody(bodies, lineIndex);
    if (owner == null || owner.isGroup) {
      continue;
    }
    lineIndexes.push(lineIndex);
  }
  return lineIndexes;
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

type FunctionBody = { endLineIndex: number; isGroup: boolean; startLineIndex: number };

type TextSpan = { end: number; start: number };
