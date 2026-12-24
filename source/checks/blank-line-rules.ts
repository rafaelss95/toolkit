import typescript from 'typescript';
import {
  descendants,
  isConst,
  parsedSource,
  scriptTexts,
  statementsOf,
} from '#source/checks/syntax-tree';

const BLANK_LINE_PATTERN = /\n\s*\n/u;
const TEST_GROUP_PATTERN = /^(?:\w+\.)*(?:describe|suite)(?:\.\w+)*$/u;

export function blankLineBetweenMemberProblems(
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  return descendants(source).flatMap((node) => {
    if (typescript.isSourceFile(node) || typescript.isModuleBlock(node)) {
      return memberGapProblems(source, node.statements);
    }
    return typescript.isObjectLiteralExpression(node)
      ? memberGapProblems(source, node.properties)
      : [];
  });
}

export function stripBlankLines(filePath: string, text: string): string {
  let stripped = text;
  for (const script of scriptTexts(filePath, text).toReversed()) {
    const source = parsedSource('snippet.ts', script.text, script.kind);
    const blankLineIndexes = new Set(
      [constGapLineIndexes(source), interiorBlankLineIndexes(source)].flat(),
    );
    const kept = script.text
      .split('\n')
      .filter((line, lineIndex) => line.trim().length > 0 || !blankLineIndexes.has(lineIndex));
    stripped = `${stripped.slice(0, script.start)}${kept.join('\n')}${stripped.slice(script.end)}`;
  }
  return stripped;
}

function constGapLineIndexes(source: typescript.SourceFile): ReadonlyArray<number> {
  return descendants(source).flatMap((node) => {
    const statements = statementsOf(node);
    return statements.flatMap((statement, index) => {
      const previous = statements[index - 1];
      return previous != null && isConstStatement(previous) && isConstStatement(statement)
        ? blankLineIndexesBetween(source, previous, statement)
        : [];
    });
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

function isConstStatement(statement: typescript.Statement): boolean {
  return (
    typescript.isVariableStatement(statement) &&
    statement.declarationList.declarations.some((declaration) => isConst(declaration))
  );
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

function functionBodies(source: typescript.SourceFile): ReadonlyArray<FunctionBody> {
  const bodies: FunctionBody[] = [];
  const groupBodies = new Set<typescript.Node>();
  for (const node of descendants(source)) {
    for (const callback of groupCallbacks(node)) {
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
  }
  return bodies;
}

function groupCallbacks(node: typescript.Node): ReadonlyArray<typescript.Node> {
  if (!typescript.isCallExpression(node)) {
    return [];
  }
  let callee = node.expression;
  while (typescript.isCallExpression(callee) || typescript.isTaggedTemplateExpression(callee)) {
    callee = typescript.isCallExpression(callee) ? callee.expression : callee.tag;
  }
  if (!TEST_GROUP_PATTERN.test(callee.getText())) {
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

function interiorBlankLineIndexes(source: typescript.SourceFile): ReadonlyArray<number> {
  const lineStarts = source.getLineStarts();
  const spans = literalSpans(source);
  const bodies = functionBodies(source);
  const lineIndexes: number[] = [];
  for (const [lineIndex, line] of source.text.split('\n').entries()) {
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

function isInsideSpan(offset: number, spans: ReadonlyArray<TextSpan>): boolean {
  return spans.some((span) => offset >= span.start && offset < span.end);
}

function literalSpans(source: typescript.SourceFile): ReadonlyArray<TextSpan> {
  return descendants(source).flatMap((node) =>
    typescript.isStringLiteralLike(node) || typescript.isTemplateExpression(node)
      ? [{ end: node.getEnd(), start: node.getStart(source) }]
      : [],
  );
}

function memberGapProblems(
  source: typescript.SourceFile,
  members: ReadonlyArray<typescript.Node>,
): ReadonlyArray<string> {
  return members.flatMap((member, index) => {
    const previous = members[index - 1];
    if (
      previous == null ||
      !isFunctionMember(previous) ||
      !isFunctionMember(member) ||
      BLANK_LINE_PATTERN.test(source.text.slice(previous.end, member.getStart(source)))
    ) {
      return [];
    }
    const names = [previous, member].map(({ name }) => name?.getText(source) ?? 'function');
    return [`${source.fileName} must keep a blank line between ${names.join(' and ')}`];
  });
}

function isFunctionMember(node: typescript.Node): node is FunctionMember {
  return typescript.isFunctionDeclaration(node) || typescript.isMethodDeclaration(node);
}

type FunctionBody = { endLineIndex: number; isGroup: boolean; startLineIndex: number };

type FunctionMember = typescript.FunctionDeclaration | typescript.MethodDeclaration;

type TextSpan = { end: number; start: number };
