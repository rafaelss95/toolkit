import typescript from 'typescript';
import { isCopyFile } from '#source/checks/file-kinds';

const NUMBER_PATTERN = /\d+(?:[.,:/]\d+)*/gu;
const ALLOWED_AFTER_PATTERN = /^(?:[ºª]|%)/u;
const ALLOWED_BEFORE_PATTERN = /(?:\bartigo\s|\p{L})$/u;
const WHOLE_PERCENT_TEXT = '100';

export function copyNumberProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  if (!isCopyFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  const visit = (node: typescript.Node): void => {
    if (typescript.isImportDeclaration(node) || typescript.isExportDeclaration(node)) {
      return;
    }
    for (const part of literalParts(node)) {
      const number = writtenNumber(part);
      if (number == null) {
        continue;
      }
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      problems.push(
        `${filePath}:${String(line + 1)} writes the number ${number} in the copy, take it as a parameter so the caller passes the number from the module that owns it`,
      );
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function isAllowedNumber(number: string, before: string, after: string): boolean {
  if (ALLOWED_BEFORE_PATTERN.test(before)) {
    return true;
  }
  if (!ALLOWED_AFTER_PATTERN.test(after)) {
    return false;
  }
  return !after.startsWith('%') || number === WHOLE_PERCENT_TEXT;
}

function literalParts(node: typescript.Node): ReadonlyArray<string> {
  if (typescript.isStringLiteralLike(node)) {
    return [node.text];
  }
  if (typescript.isTemplateExpression(node)) {
    return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)];
  }
  return [];
}

function writtenNumber(text: string): string | null {
  for (const match of text.matchAll(NUMBER_PATTERN)) {
    const [number] = match;
    const before = text.slice(0, match.index);
    const after = text.slice(match.index + number.length);
    if (!isAllowedNumber(number, before, after)) {
      return number;
    }
  }
  return null;
}
