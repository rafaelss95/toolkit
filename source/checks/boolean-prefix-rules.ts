import typescript from 'typescript';
import { formatList } from '#source/checks/format-list';

const WORD_START_PATTERN = /(?<=[a-z\d])(?=[A-Z])/gu;
const booleanPrefixes = ['can', 'has', 'is', 'should'] as const;

export function booleanPrefixProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems = new Set<string>();
  const visit = (node: typescript.Node): void => {
    const name = booleanName(node);
    if (name != null && !hasBooleanPrefix(name)) {
      problems.add(
        `${filePath} names the boolean ${name} without one of the prefixes ${formatList(booleanPrefixes)}`,
      );
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return [...problems];
}

function booleanName(node: typescript.Node): string | null {
  if (!typescript.isVariableDeclaration(node) && !typescript.isParameter(node)) {
    return null;
  }
  if (!typescript.isIdentifier(node.name) || !isBoolean(node)) {
    return null;
  }
  return node.name.text;
}

function hasBooleanPrefix(name: string): boolean {
  const snakeName = name.replaceAll(WORD_START_PATTERN, '_').toLowerCase();
  return booleanPrefixes.some(
    (prefix) => snakeName === prefix || snakeName.startsWith(`${prefix}_`),
  );
}

function isBoolean(
  node: typescript.ParameterDeclaration | typescript.VariableDeclaration,
): boolean {
  if (node.type != null) {
    return node.type.kind === typescript.SyntaxKind.BooleanKeyword;
  }
  const kind = node.initializer?.kind;
  return kind === typescript.SyntaxKind.TrueKeyword || kind === typescript.SyntaxKind.FalseKeyword;
}
