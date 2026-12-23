import type { SourceText } from '#source/checks/files';
import { isMarkdownFile, isScriptFile, isTestFile } from '#source/checks/file-kinds';
import { styleSources } from '#source/checks/style-sources';

const READ_PATTERN = /(?:var\(\s*|["'`])(--[a-z0-9-]+)/giu;
const RUNTIME_PROPERTY_PATTERN = /setProperty\(\s*["'`](--[a-z0-9-]+)/giu;
const STYLE_DECLARATION_PATTERN = /(?:@property\s+|^|[\s;{])(--[a-z0-9-]+)\s*(?::|\{)/giu;
const USAGE_PATTERN = /var\(\s*(--[a-z0-9-]+)/giu;

export function cssVariableProblems(sourceTexts: ReadonlyArray<SourceText>): ReadonlyArray<string> {
  const styles = styleSources(sourceTexts);
  const declared = declaredNames(styles, sourceTexts);
  const problems = [...deadTokenProblems(styles, sourceTexts)];
  for (const style of styles) {
    for (const match of style.text.matchAll(USAGE_PATTERN)) {
      const [, name = ''] = match;
      if (declared.has(name.toLowerCase())) {
        continue;
      }
      const lineNumber = style.text.slice(0, match.index).split('\n').length;
      problems.push(
        `${style.filePath}:${String(lineNumber)} uses undefined CSS custom property ${name}`,
      );
    }
  }
  return problems;
}

function declaredNames(
  styles: ReadonlyArray<SourceText>,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlySet<string> {
  const declared = new Set<string>();
  for (const { text } of styles) {
    for (const [, name = ''] of text.matchAll(STYLE_DECLARATION_PATTERN)) {
      declared.add(name.toLowerCase());
    }
  }
  for (const { filePath, text } of sourceTexts) {
    if (!isScriptFile(filePath)) {
      continue;
    }
    for (const [, name = ''] of text.matchAll(RUNTIME_PROPERTY_PATTERN)) {
      declared.add(name.toLowerCase());
    }
  }
  return declared;
}

function readNames(sourceTexts: ReadonlyArray<SourceText>): ReadonlySet<string> {
  const read = new Set<string>();
  for (const { filePath, text } of sourceTexts) {
    if (isMarkdownFile(filePath) || isTestFile(filePath)) {
      continue;
    }
    for (const [, name = ''] of text.matchAll(READ_PATTERN)) {
      read.add(name.toLowerCase());
    }
  }
  return read;
}

function deadTokenProblems(
  styles: ReadonlyArray<SourceText>,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const read = readNames(sourceTexts);
  const readPrefixes = [...read].filter((name) => name.endsWith('-'));
  const problems = new Set<string>();
  for (const { filePath, text } of styles) {
    if (isTestFile(filePath)) {
      continue;
    }
    for (const [, declaredName = ''] of text.matchAll(STYLE_DECLARATION_PATTERN)) {
      const name = declaredName.toLowerCase();
      if (read.has(name) || readPrefixes.some((prefix) => name.startsWith(prefix))) {
        continue;
      }
      problems.add(`${filePath} declares ${name} and nothing reads it`);
    }
  }
  return [...problems];
}
