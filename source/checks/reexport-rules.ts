import typescript from 'typescript';
import type { Configuration } from '#source/configuration';
import { relativePath } from '#source/checks/file-kinds';
import { descendants, placeOf } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

export function reexportProblems(
  root: string,
  source: typescript.SourceFile,
  { reexportPaths }: Configuration = configuration(),
): ReadonlyArray<string> {
  const path = relativePath(root, source.fileName);
  if (reexportPaths.some((allowed) => path === allowed || path.startsWith(`${allowed}/`))) {
    return [];
  }
  const importedNames = new Set(descendants(source).flatMap((node) => importedName(node) ?? []));
  return source.statements.flatMap((statement) =>
    passesOn(statement, importedNames)
      ? [
          `${placeOf(statement)} exports what another file owns, import it from that file where it is used`,
        ]
      : [],
  );
}

function importedName(node: typescript.Node): string | null {
  return typescript.isImportClause(node) ||
    typescript.isImportSpecifier(node) ||
    typescript.isNamespaceImport(node)
    ? (node.name?.text ?? null)
    : null;
}

function passesOn(statement: typescript.Statement, importedNames: ReadonlySet<string>): boolean {
  if (typescript.isExportAssignment(statement)) {
    const { expression } = statement;
    return typescript.isIdentifier(expression) && importedNames.has(expression.text);
  }
  if (!typescript.isExportDeclaration(statement)) {
    return false;
  }
  const { exportClause, moduleSpecifier } = statement;
  if (moduleSpecifier != null) {
    return true;
  }
  return (
    exportClause != null &&
    typescript.isNamedExports(exportClause) &&
    exportClause.elements.some(({ name, propertyName }) =>
      importedNames.has((propertyName ?? name).text),
    )
  );
}
