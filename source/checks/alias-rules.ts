import typescript from 'typescript';

export function aliasProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const moduleNames = moduleConstantNames(source);
  const problems: string[] = [];
  const visit = (node: typescript.Node): void => {
    const renamed = renamedConstant(node, moduleNames);
    if (renamed != null) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      problems.push(
        `${filePath}:${String(line + 1)} renames ${renamed.original} to ${renamed.name}, use ${renamed.original} directly`,
      );
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function renamedConstant(
  node: typescript.Node,
  moduleNames: ReadonlySet<string>,
): RenamedConstant | null {
  if (
    !typescript.isVariableDeclaration(node) ||
    !typescript.isIdentifier(node.name) ||
    !isConstDeclaration(node)
  ) {
    return null;
  }
  const { initializer } = node;
  if (initializer == null || !typescript.isIdentifier(initializer)) {
    return null;
  }
  return moduleNames.has(initializer.text)
    ? { name: node.name.text, original: initializer.text }
    : null;
}

function importedNames(statement: typescript.ImportDeclaration): ReadonlyArray<string> {
  const clause = statement.importClause;
  if (clause == null) {
    return [];
  }
  const names = clause.name == null ? [] : [clause.name.text];
  const bindings = clause.namedBindings;
  if (bindings == null) {
    return names;
  }
  if (typescript.isNamespaceImport(bindings)) {
    return [names, [bindings.name.text]].flat();
  }
  return [names, bindings.elements.map((element) => element.name.text)].flat();
}

function isConstDeclaration(node: typescript.VariableDeclaration): boolean {
  return (node.parent.flags & typescript.NodeFlags.Const) !== 0;
}

function moduleConstantNames(source: typescript.SourceFile): ReadonlySet<string> {
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (typescript.isImportDeclaration(statement)) {
      for (const name of importedNames(statement)) {
        names.add(name);
      }
      continue;
    }
    if (
      !typescript.isVariableStatement(statement) ||
      (statement.declarationList.flags & typescript.NodeFlags.Const) === 0
    ) {
      continue;
    }
    for (const declaration of statement.declarationList.declarations) {
      if (!typescript.isIdentifier(declaration.name)) {
        continue;
      }
      names.add(declaration.name.text);
    }
  }
  return names;
}

type RenamedConstant = { name: string; original: string };
