import typescript from 'typescript';
import {
  descendants,
  isConst,
  isNamedVariable,
  isTopLevelVariable,
  placeOf,
} from '#source/checks/syntax-tree';

export function aliasProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const nodes = descendants(source);
  const moduleNames = new Set(nodes.flatMap((node) => moduleConstantName(node) ?? []));
  const problems: string[] = [];
  for (const node of nodes) {
    if (!isNamedVariable(node) || !isConst(node) || node.initializer == null) {
      continue;
    }
    const { initializer, name } = node;
    if (!typescript.isIdentifier(initializer) || !moduleNames.has(initializer.text)) {
      continue;
    }
    problems.push(
      `${placeOf(node)} renames ${initializer.text} to ${name.text}, use ${initializer.text} directly`,
    );
  }
  return problems;
}

function moduleConstantName(node: typescript.Node): string | null {
  if (
    typescript.isImportClause(node) ||
    typescript.isImportSpecifier(node) ||
    typescript.isNamespaceImport(node)
  ) {
    return node.name?.text ?? null;
  }
  return isNamedVariable(node) && isConst(node) && isTopLevelVariable(node) ? node.name.text : null;
}
