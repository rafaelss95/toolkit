import typescript from 'typescript';
import type { ScriptSection } from '#source/checks/astro-sections';
import { frontmatterSection, scriptSections } from '#source/checks/astro-sections';
import { isAstroFile, isScriptFile, isTsxFile } from '#source/checks/file-kinds';

export function descendants(source: typescript.Node): ReadonlyArray<typescript.Node> {
  const nodes: typescript.Node[] = [];
  const visit = (node: typescript.Node): void => {
    nodes.push(node);
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return nodes;
}

export function isExit(statement: typescript.Statement): boolean {
  if (typescript.isBlock(statement)) {
    return statement.statements.length > 0 && statement.statements.every((entry) => isExit(entry));
  }
  return (
    typescript.isBreakStatement(statement) ||
    typescript.isContinueStatement(statement) ||
    typescript.isReturnStatement(statement) ||
    typescript.isThrowStatement(statement)
  );
}

export function isTopLevelVariable(declaration: typescript.VariableDeclaration): boolean {
  const statement = declaration.parent.parent;
  return typescript.isVariableStatement(statement) && typescript.isSourceFile(statement.parent);
}

export function parsedSource(
  filePath: string,
  text: string,
  kind: typescript.ScriptKind = scriptKindForPath(filePath),
): typescript.SourceFile {
  return typescript.createSourceFile(filePath, text, typescript.ScriptTarget.Latest, true, kind);
}

function scriptKindForPath(filePath: string): typescript.ScriptKind {
  return isTsxFile(filePath) ? typescript.ScriptKind.TSX : typescript.ScriptKind.TS;
}

export function scriptTexts(filePath: string, text: string): ReadonlyArray<ScriptSection> {
  if (isScriptFile(filePath)) {
    return [{ end: text.length, kind: scriptKindForPath(filePath), start: 0, text }];
  }
  if (!isAstroFile(filePath)) {
    return [];
  }
  const frontmatter = frontmatterSection(text);
  const scripts = scriptSections(text);
  return frontmatter == null ? scripts : [[frontmatter], scripts].flat();
}
