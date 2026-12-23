import { parse } from '@astrojs/compiler-rs';
import typescript from 'typescript';
import type { AstroNode } from '#source/checks/astro-tree';
import type { SourceText } from '#source/checks/files';
import type { Configuration } from '#source/configuration';
import { templateText } from '#source/checks/astro-sections';
import { isAstroNode, stringProperty } from '#source/checks/astro-tree';
import { isAstroFile, isCopyFile, isScriptFile, relativePath } from '#source/checks/file-kinds';
import { parsedSource, scriptTexts } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

const COPY_KEY_PATTERN = /^[a-z][a-zA-Z0-9]*$/u;
const COUNT_STRING_PATTERN = /\bString\((\w*[Cc]ount)\)/gu;
const ICON_CHARACTER_PATTERN = /(?![©®])[\p{Extended_Pictographic}★☆]/u;
const PLACEHOLDER_PATTERN = /\{\w+\}/u;
const skippedConsumerFolders = ['source/checks/', 'tests/'] as const;

export function copyProblems(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
  { copyFile: copyPath, copyObjects }: Configuration = configuration(),
): ReadonlyArray<string> {
  const objects = copyObjects.join('|');
  const names: CopyNames = {
    copyPath,
    referencePattern: new RegExp(String.raw`\b(?:${objects})\.text\.([A-Za-z_]\w*)`, 'gu'),
    textPrefixes: copyObjects.map((object) => `${object}.text.`),
  };
  const consumers = sourceTexts.filter(({ filePath }) => isCopyConsumer(root, filePath));
  const problems = consumers.flatMap((file) => compositionProblems(root, file, names));
  const copyFile = sourceTexts.find(({ filePath }) => isCopyFile(filePath));
  if (copyFile == null) {
    return problems;
  }
  const keys = copyTextKeys(copyFile.text);
  const consumerText = consumers.map(({ text }) => text).join('\n');
  for (const key of keys) {
    if (!COPY_KEY_PATTERN.test(key)) {
      problems.push(`${copyPath} text key ${key} must be English camelCase`);
    }
    if (
      !isReferencedKey(consumerText, key, names.referencePattern) &&
      !isQuotedKey(consumerText, key)
    ) {
      problems.push(`${copyPath} has unreferenced text key ${key}`);
    }
  }
  const definedKeys = new Set(keys);
  for (const [key, paths] of referencedKeys(root, consumers, names.referencePattern)) {
    if (definedKeys.has(key)) {
      continue;
    }
    problems.push(`${copyPath} is missing text key ${key} referenced in ${paths.join(', ')}`);
  }
  return [problems, copyTextProblems(copyPath, copyFile.text)].flat();
}

function astroCompositionLineNumbers(
  text: string,
  textPrefixes: ReadonlyArray<string>,
): ReadonlyArray<number> {
  const template = templateText(text) ?? '';
  const templateOffset = text.length - template.length;
  const lineNumbers: number[] = [];
  const visit = (value: unknown, isInsidePlus: boolean): void => {
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item, isInsidePlus);
      }
      return;
    }
    if (!isAstroNode(value) || isEmbeddedBlock(value)) {
      return;
    }
    if (isComposedCopy(value, isInsidePlus, textPrefixes)) {
      lineNumbers.push(text.slice(0, templateOffset + startOf(value)).split('\n').length);
    }
    for (const child of childValues(value)) {
      visit(child, isPlusNode(value));
    }
  };
  visit(parse(template).ast.body, false);
  return lineNumbers;
}

function childValues(value: AstroNode): ReadonlyArray<unknown> {
  return Object.entries(value).flatMap(([key, child]) => (key === 'parent' ? [] : [child]));
}

function isComposedCopy(
  value: AstroNode,
  isInsidePlus: boolean,
  textPrefixes: ReadonlyArray<string>,
): boolean {
  const isComposed =
    stringProperty(value, 'type') === 'TemplateLiteral' || (isPlusNode(value) && !isInsidePlus);
  return isComposed && hasAstroCopyText(value, textPrefixes);
}

function startOf(value: AstroNode): number {
  return typeof value.start === 'number' ? value.start : 0;
}

function isPlusNode(value: AstroNode): boolean {
  return (
    stringProperty(value, 'type') === 'BinaryExpression' &&
    stringProperty(value, 'operator') === '+'
  );
}

function astroMemberPath(value: unknown): string | null {
  if (!isAstroNode(value)) {
    return null;
  }
  if (stringProperty(value, 'type') === 'Identifier') {
    return stringProperty(value, 'name');
  }
  const objectPath = astroMemberPath(value.object);
  const property = stringProperty(value.property, 'name');
  if (objectPath == null || property == null) {
    return null;
  }
  return `${objectPath}.${property}`;
}

function compositionProblems(
  root: string,
  file: SourceText,
  { copyPath, textPrefixes }: CopyNames,
): ReadonlyArray<string> {
  const path = relativePath(root, file.filePath);
  const lineNumbers = scriptTexts(file.filePath, file.text).flatMap((script) => {
    const source = parsedSource(file.filePath, script.text, script.kind);
    return scriptCompositionOffsets(source, textPrefixes).map(
      (offset) => file.text.slice(0, script.start + offset).split('\n').length,
    );
  });
  if (isAstroFile(file.filePath)) {
    lineNumbers.push(...astroCompositionLineNumbers(file.text, textPrefixes));
  }
  return lineNumbers.map(
    (lineNumber) =>
      `${path}:${String(lineNumber)} composes copy text, use a ${copyPath} function that takes the value`,
  );
}

function copyTextKeys(text: string): ReadonlyArray<string> {
  const keys: string[] = [];
  for (const property of textProperties(text)) {
    if (property.name == null) {
      continue;
    }
    keys.push(propertyNameText(property.name));
  }
  return keys;
}

function copyTextProblems(copyPath: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const key of placeholderKeys(text)) {
    problems.push(
      `${copyPath} text key ${key} has a placeholder, use a function that takes the value`,
    );
  }
  for (const [, count = ''] of text.matchAll(COUNT_STRING_PATTERN)) {
    problems.push(
      `${copyPath} writes ${count} with String(), use countedText or countForm of @rafaelss95/toolkit/counted-text, so the words agree with the count`,
    );
  }
  for (const [lineIndex, line] of text.split('\n').entries()) {
    if (!ICON_CHARACTER_PATTERN.test(line)) {
      continue;
    }
    problems.push(`${copyPath} contains an icon character on line ${String(lineIndex + 1)}`);
  }
  return problems;
}

function hasAstroCopyText(value: unknown, textPrefixes: ReadonlyArray<string>): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => hasAstroCopyText(item, textPrefixes));
  }
  if (!isAstroNode(value)) {
    return false;
  }
  const memberPath = astroMemberPath(value);
  if (
    stringProperty(value, 'type') === 'MemberExpression' &&
    memberPath != null &&
    isCopyTextPath(memberPath, textPrefixes)
  ) {
    return true;
  }
  return Object.entries(value).some(
    ([key, child]) => key !== 'parent' && hasAstroCopyText(child, textPrefixes),
  );
}

function hasScriptCopyText(
  node: typescript.Node,
  source: typescript.SourceFile,
  textPrefixes: ReadonlyArray<string>,
): boolean {
  if (
    typescript.isPropertyAccessExpression(node) &&
    isCopyTextPath(node.getText(source), textPrefixes)
  ) {
    return true;
  }
  return (
    typescript.forEachChild(node, (child) => hasScriptCopyText(child, source, textPrefixes)) ===
    true
  );
}

function isCopyConsumer(root: string, filePath: string): boolean {
  const path = relativePath(root, filePath);
  return (
    (isScriptFile(path) || isAstroFile(path)) &&
    !isCopyFile(path) &&
    !skippedConsumerFolders.some((folder) => path.startsWith(folder))
  );
}

function isCopyTextPath(path: string, textPrefixes: ReadonlyArray<string>): boolean {
  return textPrefixes.some((prefix) => `${path}.`.startsWith(prefix));
}

function isEmbeddedBlock(value: AstroNode): boolean {
  if (stringProperty(value, 'type') !== 'JSXElement' || !isAstroNode(value.openingElement)) {
    return false;
  }
  const name = stringProperty(value.openingElement.name, 'name')?.toLowerCase();
  return name === 'script' || name === 'style';
}

function isReferencedKey(text: string, key: string, referencePattern: RegExp): boolean {
  return [...text.matchAll(referencePattern)].some(([, referencedKey]) => referencedKey === key);
}

function isQuotedKey(text: string, key: string): boolean {
  return text.includes(`"${key}"`) || text.includes(`'${key}'`);
}

function placeholderKeys(text: string): ReadonlyArray<string> {
  const keys: string[] = [];
  for (const property of textProperties(text)) {
    if (
      !typescript.isPropertyAssignment(property) ||
      !typescript.isStringLiteralLike(property.initializer) ||
      !PLACEHOLDER_PATTERN.test(property.initializer.text)
    ) {
      continue;
    }
    keys.push(propertyNameText(property.name));
  }
  return keys;
}

function propertyNameText(name: typescript.PropertyName): string {
  if (typescript.isIdentifier(name) || typescript.isStringLiteral(name)) {
    return name.text;
  }
  return name.getText();
}

function referencedKeys(
  root: string,
  consumers: ReadonlyArray<SourceText>,
  referencePattern: RegExp,
): ReadonlyMap<string, ReadonlyArray<string>> {
  const references = new Map<string, string[]>();
  for (const { filePath, text } of consumers) {
    for (const [, key = ''] of text.matchAll(referencePattern)) {
      const paths = references.get(key) ?? [];
      const path = relativePath(root, filePath);
      if (!paths.includes(path)) {
        paths.push(path);
      }
      references.set(key, paths);
    }
  }
  return references;
}

function scriptCompositionOffsets(
  source: typescript.SourceFile,
  textPrefixes: ReadonlyArray<string>,
): ReadonlyArray<number> {
  const offsets: number[] = [];
  const visit = (node: typescript.Node): void => {
    const isPlus =
      typescript.isBinaryExpression(node) &&
      node.operatorToken.kind === typescript.SyntaxKind.PlusToken &&
      !isPlusOperand(node);
    if (
      (isPlus || typescript.isTemplateExpression(node)) &&
      hasScriptCopyText(node, source, textPrefixes)
    ) {
      offsets.push(node.getStart(source));
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return offsets;
}

function isPlusOperand(node: typescript.Node): boolean {
  let { parent } = node;
  while (typescript.isParenthesizedExpression(parent)) {
    ({ parent } = parent);
  }
  return (
    typescript.isBinaryExpression(parent) &&
    parent.operatorToken.kind === typescript.SyntaxKind.PlusToken
  );
}

function textProperties(text: string): ReadonlyArray<typescript.ObjectLiteralElementLike> {
  const properties: typescript.ObjectLiteralElementLike[] = [];
  const visit = (node: typescript.Node): void => {
    const textObject = textObjectLiteral(node);
    if (textObject == null) {
      typescript.forEachChild(node, visit);
      return;
    }
    properties.push(...textObject.properties);
  };
  visit(parsedSource('copy.ts', text));
  return properties;
}

function textObjectLiteral(node: typescript.Node): typescript.ObjectLiteralExpression | null {
  if (!typescript.isPropertyAssignment(node) || propertyNameText(node.name) !== 'text') {
    return null;
  }
  let { initializer } = node;
  while (typescript.isAsExpression(initializer) || typescript.isSatisfiesExpression(initializer)) {
    ({ expression: initializer } = initializer);
  }
  return typescript.isObjectLiteralExpression(initializer) ? initializer : null;
}

type CopyNames = {
  copyPath: string;
  referencePattern: RegExp;
  textPrefixes: ReadonlyArray<string>;
};
