import typescript from 'typescript';
import { descendants } from '#source/checks/syntax-tree';

const WORD_START_PATTERN = /(?<=[a-z\d])(?=[A-Z])/gu;
const booleanPrefixes = ['can', 'has', 'is', 'should'] as const;
const listFormat = new Intl.ListFormat('en', { type: 'disjunction' });

export function booleanPrefixProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const problems = new Set<string>();
  for (const node of descendants(source)) {
    const name = booleanName(node);
    if (name == null || hasBooleanPrefix(name)) {
      continue;
    }
    problems.add(
      `${source.fileName} names the boolean ${name} without one of the prefixes ${listFormat.format(booleanPrefixes)}`,
    );
  }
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
