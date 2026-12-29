import typescript from 'typescript';
import type { ScriptSection } from '#source/checks/astro-sections';
import { frontmatterSection, scriptSections } from '#source/checks/astro-sections';
import { isAstroFile, isScriptFile, isTsxFile } from '#source/checks/file-kinds';

const logicalOperators = new Set<typescript.SyntaxKind>([
  typescript.SyntaxKind.AmpersandAmpersandToken,
  typescript.SyntaxKind.BarBarToken,
]);

export function descendants(source: typescript.Node): ReadonlyArray<typescript.Node> {
  const nodes: typescript.Node[] = [];
  const visit = (node: typescript.Node): void => {
    nodes.push(node);
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return nodes;
}

export function isConst(declaration: typescript.VariableDeclaration): boolean {
  return (typescript.getCombinedNodeFlags(declaration) & typescript.NodeFlags.Const) !== 0;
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

export function isFunctionValue(node: typescript.Node): node is FunctionValue {
  return typescript.isArrowFunction(node) || typescript.isFunctionExpression(node);
}

export function isLogical(node: typescript.Node): node is typescript.BinaryExpression {
  return typescript.isBinaryExpression(node) && logicalOperators.has(node.operatorToken.kind);
}

export function isNamedVariable(node: typescript.Node): node is NamedVariable {
  return typescript.isVariableDeclaration(node) && typescript.isIdentifier(node.name);
}

export function isTopLevelVariable(declaration: typescript.VariableDeclaration): boolean {
  const statement = declaration.parent.parent;
  return typescript.isVariableStatement(statement) && typescript.isSourceFile(statement.parent);
}

export function lineNumberOf(node: typescript.Node): number {
  const source = node.getSourceFile();
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
}

export function parsedSource(
  filePath: string,
  text: string,
  kind: typescript.ScriptKind = scriptKindForPath(filePath),
): typescript.SourceFile {
  return typescript.createSourceFile(filePath, text, typescript.ScriptTarget.Latest, true, kind);
}

export function placeOf(node: typescript.Node): string {
  return `${node.getSourceFile().fileName}:${String(lineNumberOf(node))}`;
}

export function propertyNameText(name: typescript.PropertyName): string {
  return typescript.isIdentifier(name) ||
    typescript.isNumericLiteral(name) ||
    typescript.isStringLiteral(name)
    ? name.text
    : name.getText();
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

export function statementsOf(node: typescript.Node): ReadonlyArray<typescript.Statement> {
  return typescript.isBlock(node) ||
    typescript.isCaseOrDefaultClause(node) ||
    typescript.isModuleBlock(node) ||
    typescript.isSourceFile(node)
    ? node.statements
    : [];
}

export function tokensOf(source: typescript.SourceFile): ReadonlyArray<typescript.Node> {
  const tokens: typescript.Node[] = [];
  const visit = (node: typescript.Node): void => {
    const children = node === source.endOfFileToken ? [] : node.getChildren(source);
    if (children.length === 0) {
      tokens.push(node);
    }
    for (const child of children) {
      visit(child);
    }
  };
  visit(source);
  return tokens;
}

export function withoutWrapper(expression: typescript.Expression): typescript.Expression {
  return typescript.isAsExpression(expression) ||
    typescript.isParenthesizedExpression(expression) ||
    typescript.isSatisfiesExpression(expression)
    ? withoutWrapper(expression.expression)
    : expression;
}

export type FunctionValue = typescript.ArrowFunction | typescript.FunctionExpression;
type IdentifierName = { name: typescript.Identifier };
export type NamedVariable = IdentifierName & typescript.VariableDeclaration;
