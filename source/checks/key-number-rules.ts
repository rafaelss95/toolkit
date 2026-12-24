import { parse } from '@astrojs/compiler-rs';
import typescript from 'typescript';
import type { AstroNode } from '#source/checks/astro-tree';
import {
  frontmatterSection,
  hasUnclosedFrontmatter,
  templateText,
  withoutEmbeddedBlocks,
} from '#source/checks/astro-sections';
import { isAstroNode, nodeProperty, nodeType, stringProperty } from '#source/checks/astro-tree';
import { relativePath } from '#source/checks/file-kinds';
import { isNumericLiteralExpression } from '#source/checks/numeric-literals';
import {
  descendants,
  isConst,
  isNamedVariable,
  isTopLevelVariable,
  parsedSource,
  scriptTexts,
} from '#source/checks/syntax-tree';

const checkedRootNames = new Set<string>(['scripts', 'source', 'src', 'tests']);

export function keyNumberProblems(
  root: string,
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  const [rootName = ''] = path.split('/');
  if (!checkedRootNames.has(rootName) || hasUnclosedFrontmatter(text)) {
    return [];
  }
  const frontmatter = frontmatterSection(text);
  return scriptTexts(path, text).flatMap((script) =>
    constantProblems(
      parsedSource(path, script.text, script.kind),
      script.start === frontmatter?.start ? templateUses(text) : [],
    ),
  );
}

function attributeKey(identifier: AstroNode, attribute: AstroNode | null): string | null {
  const name = nodeProperty(attribute, 'name');
  if (nodeType(attribute) !== 'JSXAttribute' || name?.start === identifier.start) {
    return null;
  }
  return stringProperty(name, 'name');
}

function constantProblems(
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
      `${source.fileName} names ${declarationName.text} only for the ${use.key} key, write ${value} on the key instead`,
    );
  }
  return problems;
}

function isExported(declaration: typescript.VariableDeclaration): boolean {
  const flags = typescript.getCombinedModifierFlags(declaration);
  return (flags & typescript.ModifierFlags.Export) !== 0;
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
  for (const node of descendants(source)) {
    if (!isNamedVariable(node) || !isTopLevelVariable(node) || !isConst(node) || isExported(node)) {
      continue;
    }
    const { initializer, name } = node;
    if (initializer != null && isNumericLiteralExpression(initializer)) {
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
  return stringProperty(key, nodeType(key) === 'Identifier' ? 'name' : 'value');
}

function scriptKey(identifier: typescript.Identifier): string | null {
  const { parent } = identifier;
  if (typescript.isPropertyAssignment(parent) && parent.initializer === identifier) {
    return parent.name.getText();
  }
  if (typescript.isJsxExpression(parent) && typescript.isJsxAttribute(parent.parent)) {
    return parent.parent.name.getText();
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
  return descendants(source).flatMap((node) =>
    typescript.isIdentifier(node) && !declarationNames.has(node) && !isScriptMemberName(node)
      ? [{ key: scriptKey(node), name: node.text }]
      : [],
  );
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
