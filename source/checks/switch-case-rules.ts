import { isAstroFile } from '#source/checks/file-kinds';

const BRACE_CASE_PATTERN = /^(?<indent>\s*)(?:case\s.+|default):\s*\{\s*$/u;
const DECLARATION_PATTERN = /^\s*(?:class|const|function|let)\s/u;

export function switchCaseBraceProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isAstroFile(filePath)) {
    return [];
  }
  const lines = text.split('\n');
  const problems: string[] = [];
  for (const [lineIndex, line] of lines.entries()) {
    const indent = BRACE_CASE_PATTERN.exec(line)?.groups?.indent;
    if (indent == null || hasOwnDeclaration(lines, lineIndex, indent)) {
      continue;
    }
    problems.push(
      `${filePath}:${String(lineIndex + 1)} wraps a switch case in braces, drop them unless the case declares a variable`,
    );
  }
  return problems;
}

function hasOwnDeclaration(
  lines: ReadonlyArray<string>,
  caseIndex: number,
  indent: string,
): boolean {
  const bodyIndent = `${indent}  `;
  for (const line of lines.slice(caseIndex + 1)) {
    if (line === `${indent}}`) {
      return false;
    }
    if (
      line.startsWith(bodyIndent) &&
      !line.startsWith(`${bodyIndent} `) &&
      DECLARATION_PATTERN.test(line)
    ) {
      return true;
    }
  }
  return false;
}
