import { parse } from '@astrojs/compiler-rs';
import typescript from 'typescript';
import type { AstroNode } from '#source/checks/astro-tree';
import {
  frontmatterSection,
  hasUnclosedFrontmatter,
  scriptSections,
  templateText,
  withoutEmbeddedBlocks,
} from '#source/checks/astro-sections';
import { isAstroNode, nodeProperty, nodeType, stringProperty } from '#source/checks/astro-tree';
import { isAstroFile, isScriptFile, relativePath } from '#source/checks/file-kinds';
import { isNumericLiteralExpression } from '#source/checks/numeric-literals';
import { parsedSource } from '#source/checks/syntax-tree';

const checkedRootNames = new Set<string>(['scripts', 'source', 'src', 'tests']);

export function keyNumberProblems(
  root: string,
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  const [rootName = ''] = path.split('/');
  if (!checkedRootNames.has(rootName)) {
    return [];
  }
  if (isScriptFile(path)) {
    return constantProblems(path, parsedSource(path, text), []);
  }
  if (!isAstroFile(path) || hasUnclosedFrontmatter(text)) {
    return [];
  }
  const problems = scriptSections(text).flatMap((section) =>
    constantProblems(path, parsedSource(path, section.text, section.kind), []),
  );
  const frontmatter = frontmatterSection(text);
  if (frontmatter != null) {
    const source = parsedSource(path, frontmatter.text, frontmatter.kind);
    problems.push(...constantProblems(path, source, templateUses(text)));
  }
  return problems;
}

function attributeKey(identifier: AstroNode, attribute: AstroNode | null): string | null {
  const name = nodeProperty(attribute, 'name');
  if (nodeType(attribute) !== 'JSXAttribute' || name?.start === identifier.start) {
    return null;
  }
  return stringProperty(name, 'name');
}

function constantProblems(
  path: string,
  source: typescript.SourceFile,
  outsideUses: ReadonlyArray<KeyedUse>,
): ReadonlyArray<string> {
  const constants = numericConstants(source);
  const uses = [scriptUses(source, constants), outsideUses].flat();
  const problems: string[] = [];
  for (const { declarationName, value } of constants) {
    const [use, ...otherUses] = uses.filter(({ name }) => name === declarationName.text);
    if (use?.key == null || otherUses.length > 0) {
      continue;
    }
    problems.push(
      `${path} names ${declarationName.text} only for the ${use.key} key, write ${value} on the key instead`,
    );
  }
  return problems;
}

function isExported(statement: typescript.VariableStatement): boolean {
  return (
    statement.modifiers?.some(
      (modifier) => modifier.kind === typescript.SyntaxKind.ExportKeyword,
    ) === true
  );
}

function isScriptMemberName(identifier: typescript.Identifier): boolean {
  const { parent } = identifier;
  return (
    (typescript.isEnumMember(parent) ||
      typescript.isPropertyAccessExpression(parent) ||
      typescript.isPropertyAssignment(parent)) &&
    parent.name === identifier
  );
}

function isTemplateMemberName(field: string, ancestors: ReadonlyArray<AstroNode>): boolean {
  const parent = ancestors.at(-1);
  if (parent == null || parent.computed === true) {
    return false;
  }
  switch (nodeType(parent)) {
    case 'MemberExpression':
      return field === 'property';
    case 'Property':
      return field === 'key';
  }
  return false;
}

function numericConstants(source: typescript.SourceFile): ReadonlyArray<NumericConstant> {
  const constants: NumericConstant[] = [];
  for (const statement of source.statements) {
    if (
      !typescript.isVariableStatement(statement) ||
      (statement.declarationList.flags & typescript.NodeFlags.Const) === 0 ||
      isExported(statement)
    ) {
      continue;
    }
    for (const { initializer, name } of statement.declarationList.declarations) {
      if (
        !typescript.isIdentifier(name) ||
        initializer == null ||
        !isNumericLiteralExpression(initializer)
      ) {
        continue;
      }
      constants.push({ declarationName: name, value: initializer.getText(source) });
    }
  }
  return constants;
}

function propertyKey(identifier: AstroNode, property: AstroNode | null): string | null {
  if (property?.value !== identifier || property.computed === true || property.shorthand === true) {
    return null;
  }
  const key = nodeProperty(property, 'key');
  const name =
    nodeType(key) === 'Identifier' ? stringProperty(key, 'name') : stringProperty(key, 'value');
  return name;
}

function scriptKey(
  identifier: typescript.Identifier,
  source: typescript.SourceFile,
): string | null {
  const { parent } = identifier;
  if (typescript.isPropertyAssignment(parent) && parent.initializer === identifier) {
    return parent.name.getText(source);
  }
  if (typescript.isJsxExpression(parent) && typescript.isJsxAttribute(parent.parent)) {
    return parent.parent.name.getText(source);
  }
  return null;
}

function scriptUses(
  source: typescript.SourceFile,
  constants: ReadonlyArray<NumericConstant>,
): ReadonlyArray<KeyedUse> {
  const declarationNames = new Set<typescript.Node>(
    constants.map(({ declarationName }) => declarationName),
  );
  const uses: KeyedUse[] = [];
  const visit = (node: typescript.Node): void => {
    if (typescript.isIdentifier(node) && !declarationNames.has(node) && !isScriptMemberName(node)) {
      uses.push({ key: scriptKey(node, source), name: node.text });
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return uses;
}

function templateKey(identifier: AstroNode, ancestors: ReadonlyArray<AstroNode>): string | null {
  const [parent = null, grandparent = null] = ancestors.toReversed();
  switch (nodeType(parent)) {
    case 'JSXExpressionContainer':
      return attributeKey(identifier, grandparent);
    case 'Property':
      return propertyKey(identifier, parent);
  }
  return null;
}

function templateUses(text: string): ReadonlyArray<KeyedUse> {
  const uses: KeyedUse[] = [];
  const visit = (value: unknown, field: string, ancestors: ReadonlyArray<AstroNode>): void => {
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item, field, ancestors);
      }
      return;
    }
    if (!isAstroNode(value)) {
      return;
    }
    if (nodeType(value) === 'Identifier' && !isTemplateMemberName(field, ancestors)) {
      uses.push({ key: templateKey(value, ancestors), name: stringProperty(value, 'name') ?? '' });
    }
    for (const [childField, child] of Object.entries(value)) {
      visit(child, childField, [...ancestors, value]);
    }
  };
  const markup = withoutEmbeddedBlocks(templateText(text) ?? '');
  visit(parse(markup).ast.body, 'body', []);
  return uses;
}

type KeyedUse = { key: string | null; name: string };

type NumericConstant = { declarationName: typescript.Identifier; value: string };
