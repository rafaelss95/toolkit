import typescript from 'typescript';
import type { SourceText } from '#source/checks/files';
import { templateText, withoutEmbeddedBlocks } from '#source/checks/astro-sections';
import { withoutComments } from '#source/checks/css-text';
import {
  isCssFile,
  isDataFile,
  isMarkupFile,
  isScriptFile,
  isSvgFile,
  isTestFile,
  isUnitTestFile,
} from '#source/checks/file-kinds';
import { ATTRIBUTE_VALUE_PATTERN, markupTags } from '#source/checks/markup-tags';
import { descendants, parsedSource, scriptTexts } from '#source/checks/syntax-tree';

const comparisonKinds = new Set<typescript.SyntaxKind>([
  typescript.SyntaxKind.EqualsEqualsEqualsToken,
  typescript.SyntaxKind.ExclamationEqualsEqualsToken,
]);
const GAP_PATTERN = /[^a-z\d]+/gu;
const HTML_NAME_PATTERN = /^[a-z]/u;
const NAME_PART_PATTERN = /^[\w-]*$/u;
const OTHER_ATTRIBUTE_PATTERN = new RegExp(
  `(?<![\\w-])(?!data-part=)[\\w:-]+=(?:${ATTRIBUTE_VALUE_PATTERN.source})`,
  'gu',
);
const PART_SELECTOR_PATTERN = /\[data-part=(?<quote>["']?)(?<name>[\w-]+)\k<quote>\]/gu;
const PART_SELECTOR_START_PATTERN = /\[data-part=["']$/u;
const QUOTED_NAME_PATTERN = /(?<!\[data-part=|\bclass=)["'`](?<name>[\w-]+)["'`]/gu;
const STYLE_BLOCK_PATTERN = /<style\b[^>]*>[\s\S]*?<\/style>/giu;
const SUBSTITUTION_PATTERN = /\$\{[^}]*\}/gu;
const TEMPLATE_PATTERN = /part=\{[^`}]*`(?<name>[^`]*)`/giu;
const WORD_EDGE_PATTERN = /[a-z]-|-[a-z]/iu;
const WRITTEN_PART_PATTERN = /(?<![@[])data-part=["'](?<name>(?:[\w-]|\$\{[^}]*\})+)/gu;

export function partNameProblems(sourceTexts: ReadonlyArray<SourceText>): ReadonlyArray<string> {
  const scripts = sourceTexts.flatMap((file) => parsedScripts(file));
  const helpers = partHelpers(scripts);
  const lookups = [
    scripts.flatMap((script) => scriptLookups(script, helpers)),
    sourceTexts.flatMap((file) => styleLookups(file)),
  ].flat();
  const writtenTexts = new Set(
    [
      sourceTexts.flatMap((file) => writtenInFile(file)),
      scripts.flatMap((script) => writtenInScript(script, helpers)),
    ].flat(),
  );
  const patterns = [...writtenTexts].flatMap((text) => templatePattern(text) ?? []);
  const plainNames = new Set(Array.from(writtenTexts, (text) => plainName(text)));
  const problems = new Map<string, string>();
  for (const { filePath, lineNumber, name } of lookups) {
    const key = `${filePath} ${name}`;
    const isWritten =
      plainNames.has(plainName(name)) || patterns.some((pattern) => pattern.test(name));
    if (isWritten || problems.has(key)) {
      continue;
    }
    problems.set(
      key,
      `${filePath}:${String(lineNumber)} looks for the part ${name}, which nothing writes in a data-part, use the name the markup has now or remove it`,
    );
  }
  return [...problems.values()];
}

function helperArgument(node: typescript.Node, helpers: PartHelpers): typescript.Node | null {
  if (!typescript.isCallExpression(node) || !typescript.isIdentifier(node.expression)) {
    return null;
  }
  const index = helpers.get(node.expression.text);
  return index == null ? null : (node.arguments[index] ?? null);
}

function helperIndex(
  { body, parameters }: typescript.FunctionDeclaration,
  helpers: PartHelpers,
): number {
  const names = parameters.map(({ name }) => name.getText());
  for (const node of body == null ? [] : descendants(body)) {
    const value = selectorValue(node) ?? helperArgument(node, helpers);
    if (value != null && names.includes(value.getText())) {
      return names.indexOf(value.getText());
    }
  }
  return -1;
}

function isCompared({ parent }: typescript.Node): boolean {
  return (
    typescript.isCaseClause(parent) ||
    (typescript.isBinaryExpression(parent) && comparisonKinds.has(parent.operatorToken.kind))
  );
}

function lookupsIn(
  text: string,
  filePath: string,
  firstLineNumber: number,
): ReadonlyArray<PartLookup> {
  return Array.from(text.matchAll(PART_SELECTOR_PATTERN), ({ groups, index }) => ({
    filePath,
    lineNumber: firstLineNumber + lineIndex(text, index),
    name: groups?.name ?? '',
  }));
}

function lineIndex(text: string, end: number): number {
  return text.slice(0, end).split('\n').length - 1;
}

function matchedNames(text: string, pattern: RegExp): ReadonlyArray<string> {
  return Array.from(text.matchAll(pattern), ({ groups }) => groups?.name ?? '');
}

function parsedScripts({ filePath, text }: SourceText): ReadonlyArray<ParsedScript> {
  if (isUnitTestFile(filePath)) {
    return [];
  }
  return scriptTexts(filePath, text).map((section) => ({
    filePath,
    firstLineNumber: lineIndex(text, section.start) + 1,
    nodes: descendants(parsedSource(filePath, section.text, section.kind)),
    text: section.text,
  }));
}

function partHelpers(scripts: ReadonlyArray<ParsedScript>): PartHelpers {
  const functions = new Map<string, typescript.FunctionDeclaration[]>();
  for (const node of scripts.flatMap(({ nodes }) => nodes)) {
    if (!typescript.isFunctionDeclaration(node) || node.name == null) {
      continue;
    }
    const { text: name } = node.name;
    functions.set(name, [functions.get(name) ?? [], [node]].flat());
  }
  const helpers = new Map<string, number>();
  let size = -1;
  while (size !== helpers.size) {
    ({ size } = helpers);
    for (const [name, declarations] of functions) {
      const [index = -1, ...others] = new Set(
        declarations.map((declaration) => helperIndex(declaration, helpers)),
      );
      if (index === -1 || others.length > 0) {
        continue;
      }
      helpers.set(name, index);
    }
  }
  return helpers;
}

function partMarkup(markup: string): string {
  const texts: string[] = [];
  let index = 0;
  for (const { end, name, start, text } of markupTags(markup)) {
    texts.push(
      markup.slice(index, start),
      HTML_NAME_PATTERN.test(name) ? text.replaceAll(OTHER_ATTRIBUTE_PATTERN, '') : text,
    );
    index = end;
  }
  return [texts, [markup.slice(index)]].flat().join('');
}

function plainName(text: string): string {
  return text.normalize('NFD').toLowerCase().replaceAll(GAP_PATTERN, '');
}

function scriptLookups(
  { filePath, firstLineNumber, nodes, text }: ParsedScript,
  helpers: PartHelpers,
): ReadonlyArray<PartLookup> {
  const lookups: PartLookup[] = [];
  for (const node of nodes) {
    if (typescript.isStringLiteralLike(node) || typescript.isTemplateExpression(node)) {
      const lineNumber = firstLineNumber + lineIndex(text, node.getStart());
      lookups.push(...lookupsIn(node.getText(), filePath, lineNumber));
    }
    const argument = helperArgument(node, helpers);
    if (argument != null && typescript.isStringLiteralLike(argument)) {
      const lineNumber = firstLineNumber + lineIndex(text, argument.getStart());
      lookups.push({ filePath, lineNumber, name: argument.text });
    }
  }
  return lookups;
}

function selectorValue(node: typescript.Node): typescript.Node | null {
  if (!typescript.isTemplateExpression(node)) {
    return null;
  }
  const [span] = node.templateSpans;
  return span != null && PART_SELECTOR_START_PATTERN.test(node.head.text) ? span.expression : null;
}

function styleLookups({ filePath, text }: SourceText): ReadonlyArray<PartLookup> {
  if (isCssFile(filePath)) {
    return lookupsIn(withoutComments(text), filePath, 1);
  }
  if (!isMarkupFile(filePath)) {
    return [];
  }
  return [...text.matchAll(STYLE_BLOCK_PATTERN)].flatMap(({ 0: block, index }) =>
    lookupsIn(withoutComments(block), filePath, lineIndex(text, index) + 1),
  );
}

function templatePattern(text: string): RegExp | null {
  const fixedParts = text.split(SUBSTITUTION_PATTERN);
  const isName =
    fixedParts.length > 1 &&
    fixedParts.every((part) => NAME_PART_PATTERN.test(part)) &&
    fixedParts.some((part) => WORD_EDGE_PATTERN.test(part));
  return isName ? new RegExp(`^${fixedParts.join('.+')}$`, 'u') : null;
}

function writtenInFile({ filePath, text }: SourceText): ReadonlyArray<string> {
  if (isDataFile(filePath)) {
    return matchedNames(text, QUOTED_NAME_PATTERN);
  }
  if (isScriptFile(filePath) || isSvgFile(filePath)) {
    return matchedNames(text, WRITTEN_PART_PATTERN);
  }
  if (!isMarkupFile(filePath)) {
    return [];
  }
  const markup = partMarkup(withoutEmbeddedBlocks(templateText(text) ?? ''));
  return [matchedNames(markup, QUOTED_NAME_PATTERN), matchedNames(markup, TEMPLATE_PATTERN)].flat();
}

function writtenInScript(
  { filePath, nodes }: ParsedScript,
  helpers: PartHelpers,
): ReadonlyArray<string> {
  if (isTestFile(filePath)) {
    return [];
  }
  const lookedUp = new Set(nodes.map((node) => helperArgument(node, helpers)));
  return nodes.flatMap((node) => {
    if (typescript.isTemplateExpression(node)) {
      return [node.getText().slice(1, -1)];
    }
    const isText = typescript.isStringLiteralLike(node);
    return isText && !lookedUp.has(node) && !isCompared(node) ? [node.text] : [];
  });
}

type ParsedScript = {
  filePath: string;
  firstLineNumber: number;
  nodes: ReadonlyArray<typescript.Node>;
  text: string;
};

type PartHelpers = ReadonlyMap<string, number>;

type PartLookup = { filePath: string; lineNumber: number; name: string };
