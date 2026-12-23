import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import typescript from 'typescript';
import {
  isJsonFile,
  isMarkdownFile,
  isMarkupFile,
  isPackageJsonFile,
  isPackageLockFile,
  isScriptFile,
  isTsxFile,
  isTypeScriptSourceFile,
  relativePath,
} from '#source/checks/file-kinds';
import { listFiles } from '#source/checks/files';
import { parsedSource } from '#source/checks/syntax-tree';

const SPACE_PATTERN = /\s+/u;
const LIST_MARKER_LENGTH = 2;
const CHECK_SCRIPT_PATTERN = /"check":\s*"([^"]+)"/u;
const CLASS_ATTRIBUTE_PATTERN = /(?<![\w:-])(?:class|className)=(?:"([^"{}]*)"|'([^'{}]*)')/gu;
const MINIMUM_SORTABLE_COUNT = 2;
const SORT_MARKER_PATTERN = /<!-- sort:([a-z0-9-]+) -->/gu;
const SORTABLE_LITERAL_PATTERN = /^[a-z0-9.*/_-]+$/u;
const sortedLiteralRootNames = new Set<string>(['scripts', 'source', 'src']);
const TABLE_SEPARATOR_PATTERN = /^\|\s*:?-{3,}/u;

export function checkSorted(root: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const filePath of listFiles(root)) {
    problems.push(...fileProblems(root, filePath));
  }
  for (const requiredPath of ['.gitignore', 'README.md']) {
    if (existsSync(join(root, requiredPath))) {
      continue;
    }
    problems.push(`${join(root, requiredPath)} is missing`);
  }
  return problems;
}

function checkScriptProblems(filePath: string, text: string): ReadonlyArray<string> {
  const [, script = ''] = CHECK_SCRIPT_PATTERN.exec(text) ?? [];
  const steps = script.split(' && ');
  return isSorted(steps) ? [] : [`${filePath} check runs ${steps.join(', ')} out of order`];
}

function classNameProblems(filePath: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const match of text.matchAll(CLASS_ATTRIBUTE_PATTERN)) {
    const [, doubleQuoted, singleQuoted] = match;
    const classes = (doubleQuoted ?? singleQuoted ?? '')
      .split(SPACE_PATTERN)
      .filter((name) => name.length > 0);
    if (isSorted(classes)) {
      continue;
    }
    const lineNumber = text.slice(0, match.index).split('\n').length;
    problems.push(
      `${filePath}:${String(lineNumber)} class names are not sorted: ${classes.join(' ')}`,
    );
  }
  return problems;
}

function enumMemberProblems(
  filePath: string,
  declaration: typescript.EnumDeclaration,
): ReadonlyArray<string> {
  const names = declaration.members.map((member) => propertyNameText(member.name));
  if (isSorted(names)) {
    return [];
  }
  return [`${filePath} ${declaration.name.text} members are not sorted: ${names.join(', ')}`];
}

function fileProblems(root: string, filePath: string): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  if (path === '.gitignore') {
    return gitignoreProblems(readFileSync(filePath, 'utf8'));
  }
  if (isPackageJsonFile(filePath)) {
    return [
      jsonFileProblems(filePath),
      checkScriptProblems(path, readFileSync(filePath, 'utf8')),
    ].flat();
  }
  if (isJsonFile(filePath) && !isPackageLockFile(filePath)) {
    return jsonFileProblems(filePath);
  }
  if (isMarkdownFile(filePath)) {
    return markedListProblems(path, readFileSync(filePath, 'utf8'));
  }
  if (isMarkupFile(filePath)) {
    return classNameProblems(path, readFileSync(filePath, 'utf8'));
  }
  return isScriptFile(filePath) ? scriptFileProblems(path, filePath) : [];
}

function scriptFileProblems(path: string, filePath: string): ReadonlyArray<string> {
  const text = readFileSync(filePath, 'utf8');
  const source = parsedSource(filePath, text);
  const [rootName = ''] = path.split('/');
  return [
    isTsxFile(filePath) ? classNameProblems(path, text) : [],
    isTypeScriptSourceFile(filePath) ? structureProblems(filePath, source) : [],
    sortedLiteralRootNames.has(rootName) ? literalListProblems(filePath, source) : [],
  ].flat();
}

function gitignoreProblems(text: string): ReadonlyArray<string> {
  const entries: string[] = [];
  for (const line of text.split('\n')) {
    const entry = line.trim();
    if (entry.length > 0 && !entry.startsWith('#')) {
      entries.push(entry);
    }
  }
  return isSorted(entries) ? [] : ['.gitignore entries are not sorted'];
}

function isSorted(values: ReadonlyArray<string>): boolean {
  return values.every((value, index) => index === 0 || (values[index - 1] ?? '') <= value);
}

function jsonFileProblems(filePath: string): ReadonlyArray<string> {
  try {
    const value: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
    return jsonKeyProblems(filePath, value, '$');
  } catch {
    return [`${filePath} is not valid JSON`];
  }
}

function jsonKeyProblems(filePath: string, value: unknown, pointer: string): ReadonlyArray<string> {
  if (Array.isArray(value)) {
    return value.flatMap((item: unknown, index) =>
      jsonKeyProblems(filePath, item, `${pointer}[${String(index)}]`),
    );
  }
  if (typeof value !== 'object' || value == null) {
    return [];
  }
  const entries = Object.entries(value);
  if (!isSorted(entries.map(([key]) => key))) {
    return [`${filePath} ${pointer} keys are not sorted`];
  }
  return entries.flatMap(([key, child]: [string, unknown]) =>
    jsonKeyProblems(filePath, child, `${pointer}.${key}`),
  );
}

function literalListProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const visit = (node: typescript.Node): void => {
    if (
      typescript.isVariableDeclaration(node) &&
      typescript.isIdentifier(node.name) &&
      isConstDeclaration(node) &&
      node.initializer != null
    ) {
      const values = stringLiteralList(node.initializer);
      const isSortable =
        values.length >= MINIMUM_SORTABLE_COUNT &&
        values.every((value) => SORTABLE_LITERAL_PATTERN.test(value) && !value.startsWith('--'));
      if (isSortable && !isSorted(values)) {
        problems.push(`${filePath} ${node.name.text} entries are not sorted: ${values.join(', ')}`);
      }
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function markedListItems(body: string): ReadonlyArray<string> {
  const items: string[] = [];
  const lines = body.split('\n').map((line) => line.trim());
  for (const [index, line] of lines.entries()) {
    if (line.startsWith('- ')) {
      items.push(line.slice(LIST_MARKER_LENGTH).trim());
      continue;
    }
    const isHeader = TABLE_SEPARATOR_PATTERN.test(lines[index + 1] ?? '');
    if (!line.startsWith('|') || isHeader || TABLE_SEPARATOR_PATTERN.test(line)) {
      continue;
    }
    const [, firstCell = ''] = line.split('|');
    items.push(firstCell.trim());
  }
  return items;
}

function markedListProblems(path: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const match of text.matchAll(SORT_MARKER_PATTERN)) {
    const [marker, name = ''] = match;
    const bodyStart = match.index + marker.length;
    const bodyEnd = text.indexOf(`<!-- /sort:${name} -->`, bodyStart);
    if (bodyEnd === -1) {
      problems.push(`${path} is missing the ${name} sort end marker`);
      continue;
    }
    const items = markedListItems(text.slice(bodyStart, bodyEnd));
    if (!isSorted(items)) {
      problems.push(`${path} ${name} is not sorted: ${items.join(', ')}`);
    }
  }
  return problems;
}

function propertyNameText(name: typescript.PropertyName): string {
  if (
    typescript.isIdentifier(name) ||
    typescript.isNumericLiteral(name) ||
    typescript.isStringLiteral(name)
  ) {
    return name.text;
  }
  return name.getText();
}

function isConstDeclaration(node: typescript.VariableDeclaration): boolean {
  return (
    typescript.isVariableDeclarationList(node.parent) &&
    (node.parent.flags & typescript.NodeFlags.Const) !== 0
  );
}

function isSetOfList(expression: typescript.Expression): expression is typescript.NewExpression {
  return (
    typescript.isNewExpression(expression) &&
    typescript.isIdentifier(expression.expression) &&
    expression.expression.text === 'Set'
  );
}

function stringLiteralList(initializer: typescript.Expression): ReadonlyArray<string> {
  let expression = initializer;
  while (typescript.isAsExpression(expression) || typescript.isSatisfiesExpression(expression)) {
    ({ expression } = expression);
  }
  if (isSetOfList(expression)) {
    const [argument] = expression.arguments ?? [];
    return argument == null ? [] : stringLiteralList(argument);
  }
  return typescript.isArrayLiteralExpression(expression) ? arrayTexts(expression) : [];
}

function arrayTexts(expression: typescript.ArrayLiteralExpression): ReadonlyArray<string> {
  const values: string[] = [];
  for (const element of expression.elements) {
    if (!typescript.isStringLiteral(element)) {
      return [];
    }
    values.push(element.text);
  }
  return values;
}

function structureProblems(filePath: string, source: typescript.SourceFile): ReadonlyArray<string> {
  const problems = [...typeAliasPlacementProblems(filePath, source.statements)];
  const visit = (node: typescript.Node): void => {
    if (typescript.isEnumDeclaration(node)) {
      problems.push(...enumMemberProblems(filePath, node));
    }
    if (typescript.isTypeAliasDeclaration(node) && typescript.isTypeLiteralNode(node.type)) {
      problems.push(...typeFieldProblems(filePath, node.name.text, node.type));
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function typeAliasPlacementProblems(
  filePath: string,
  statements: ReadonlyArray<typescript.Statement>,
): ReadonlyArray<string> {
  const firstTypeIndex = statements.findIndex((statement) =>
    typescript.isTypeAliasDeclaration(statement),
  );
  if (firstTypeIndex === -1) {
    return [];
  }
  const trailing = statements.slice(firstTypeIndex);
  const problems: string[] = [];
  if (!trailing.every((statement) => typescript.isTypeAliasDeclaration(statement))) {
    problems.push(`${filePath} must declare type aliases at the end of the file`);
  }
  const names: string[] = [];
  for (const statement of trailing) {
    if (!typescript.isTypeAliasDeclaration(statement)) {
      continue;
    }
    names.push(statement.name.text);
  }
  if (!isSorted(names)) {
    problems.push(`${filePath} type aliases are not sorted: ${names.join(', ')}`);
  }
  return problems;
}

function typeFieldProblems(
  filePath: string,
  typeName: string,
  node: typescript.TypeLiteralNode,
): ReadonlyArray<string> {
  const names: string[] = [];
  for (const member of node.members) {
    if (!typescript.isPropertySignature(member)) {
      return [];
    }
    names.push(propertyNameText(member.name));
  }
  if (isSorted(names)) {
    return [];
  }
  return [`${filePath} ${typeName} fields are not sorted: ${names.join(', ')}`];
}
