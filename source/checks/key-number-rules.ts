import { parse } from '@astrojs/compiler-rs';
import typescript from 'typescript';
import type { JsonRecord } from '#source/json-values';
import {
  frontmatterSection,
  templateText,
  withoutEmbeddedBlocks,
} from '#source/checks/astro-sections';
import { isAstroFile, relativePath } from '#source/checks/file-kinds';
import { isNumericLiteralExpression } from '#source/checks/numeric-literals';
import {
  descendants,
  isConst,
  isNamedVariable,
  isTopLevelVariable,
  parsedSource,
  scriptTexts,
} from '#source/checks/syntax-tree';
import { isRecord, textAt, valueAt } from '#source/json-values';

const checkedRootNames = new Set<string>(['scripts', 'source', 'src', 'tests']);

export function keyNumberProblems(
  root: string,
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  const [rootName = ''] = path.split('/');
  const template = isAstroFile(path) ? templateText(text) : '';
  if (!checkedRootNames.has(rootName) || template == null) {
    return [];
  }
  const frontmatter = frontmatterSection(text);
  return scriptTexts(path, text).flatMap((script) =>
    constantProblems(
      parsedSource(path, script.text, script.kind),
      script.start === frontmatter?.start ? templateUses(template) : [],
    ),
  );
}

function attributeKey(identifier: JsonRecord, attribute: JsonRecord | null): string | null {
  return attribute?.type !== 'JSXAttribute' ||
    valueAt(attribute, ['name', 'start']) === identifier.start
    ? null
    : textAt(attribute, ['name', 'name']);
}

function constantProblems(
  source: typescript.SourceFile,
  outsideUses: ReadonlyArray<KeyedUse>,
): ReadonlyArray<string> {
  const constants = numericConstants(source);
  const usesByName = Map.groupBy(
    [scriptUses(source, constants), outsideUses].flat(),
    ({ name }) => name,
  );
  const problems: string[] = [];
  for (const { declarationName, value } of constants) {
    const [use, ...otherUses] = usesByName.get(declarationName.text) ?? [];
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

function isTemplateMemberName(field: string, ancestors: ReadonlyArray<JsonRecord>): boolean {
  const parent = ancestors.at(-1);
  if (parent == null || parent.computed === true) {
    return false;
  }
  switch (parent?.type) {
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

function propertyKey(identifier: JsonRecord, property: JsonRecord | null): string | null {
  if (property?.value !== identifier || property.computed === true || property.shorthand === true) {
    return null;
  }
  const isIdentifier = textAt(property, ['key', 'type']) === 'Identifier';
  return textAt(property, ['key', isIdentifier ? 'name' : 'value']);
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

function templateKey(identifier: JsonRecord, ancestors: ReadonlyArray<JsonRecord>): string | null {
  const [parent = null, grandparent = null] = ancestors.toReversed();
  switch (parent?.type) {
    case 'JSXExpressionContainer':
      return attributeKey(identifier, grandparent);
    case 'Property':
      return propertyKey(identifier, parent);
  }
  return null;
}

function templateUses(template: string): ReadonlyArray<KeyedUse> {
  const uses: KeyedUse[] = [];
  const visit = (value: unknown, field: string, ancestors: ReadonlyArray<JsonRecord>): void => {
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item, field, ancestors);
      }
      return;
    }
    if (!isRecord(value)) {
      return;
    }
    if (value.type === 'Identifier' && !isTemplateMemberName(field, ancestors)) {
      uses.push({ key: templateKey(value, ancestors), name: textAt(value, ['name']) ?? '' });
    }
    for (const [childField, child] of Object.entries(value)) {
      visit(child, childField, [...ancestors, value]);
    }
  };
  visit(parse(withoutEmbeddedBlocks(template)).ast.body, 'body', []);
  return uses;
}

type KeyedUse = { key: string | null; name: string };

type NumericConstant = { declarationName: typescript.Identifier; value: string };
