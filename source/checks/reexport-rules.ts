import typescript from 'typescript';
import type { Configuration } from '#source/configuration';
import { normalizedPath } from '#source/checks/file-kinds';
import { descendants, placeOf } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

export function reexportProblems(
  source: typescript.SourceFile,
  { reexportPaths }: Configuration = configuration(),
): ReadonlyArray<string> {
  const path = `/${normalizedPath(source.fileName)}`;
  if (
    reexportPaths.some((allowed) => path.endsWith(`/${allowed}`) || path.includes(`/${allowed}/`))
  ) {
    return [];
  }
  const importedNames = new Set(descendants(source).flatMap((node) => importedName(node) ?? []));
  return source.statements.flatMap((statement) =>
    typescript.isExportDeclaration(statement) && passesOn(statement, importedNames)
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

function passesOn(
  { exportClause, moduleSpecifier }: typescript.ExportDeclaration,
  importedNames: ReadonlySet<string>,
): boolean {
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
