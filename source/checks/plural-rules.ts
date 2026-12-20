import typescript from 'typescript';
import { measureWords } from '#source/checks/measure-words';
import { descendants } from '#source/checks/syntax-tree';

const MINIMUM_ITEM_COUNT = 2;
const MEASURE_PATTERN = /In(?:[A-Z][a-z]+){1,2}$/u;
const PARTICIPLE_PATTERN = /(?:ed|ing)$/u;
const singularNouns = new Set<string>([
  'building',
  'drawing',
  'evening',
  'feed',
  'greeting',
  'heading',
  'king',
  'listing',
  'morning',
  'painting',
  'rating',
  'ring',
  'seed',
  'setting',
  'speed',
  'spring',
  'string',
  'thing',
  'warning',
  'wing',
]);
const collectiveWords = new Set<string>([
  'cast',
  'children',
  'data',
  'feet',
  'grid',
  'history',
  'list',
  'media',
  'men',
  'order',
  'pair',
  'palette',
  'path',
  'people',
  'point',
  'position',
  'queue',
  'range',
  'row',
  'sequence',
  'stack',
  'teeth',
  'women',
]);
const LAST_WORD_PATTERN = /(?:^|[a-z\d_])(?<word>[A-Z]?[a-z]+|[A-Z]+)\d*$/u;

export function pluralProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    const numberName = numberNamedAsList(node);
    if (numberName != null) {
      problems.push(`${filePath} names the number ${numberName} as a list, end it in Count`);
    }
    if (
      !typescript.isVariableDeclaration(node) ||
      !typescript.isIdentifier(node.name) ||
      node.initializer == null ||
      !isCollection(node.initializer) ||
      isPlural(node.name.text)
    ) {
      continue;
    }
    problems.push(`${filePath} names the list ${node.name.text} in the singular`);
  }
  return problems;
}

function isCollection(initializer: typescript.Expression): boolean {
  let current = initializer;
  while (typescript.isAsExpression(current) || typescript.isSatisfiesExpression(current)) {
    ({ expression: current } = current);
  }
  return (
    typescript.isArrayLiteralExpression(current) &&
    current.elements.length >= MINIMUM_ITEM_COUNT &&
    current.elements.every((element) => isNamedItem(element))
  );
}

function isNamedItem(element: typescript.Expression): boolean {
  return typescript.isStringLiteralLike(element) || typescript.isObjectLiteralExpression(element);
}

function isPlural(name: string): boolean {
  const word = lastWord(name.replace(MEASURE_PATTERN, ''));
  return (
    collectiveWords.has(word) ||
    (PARTICIPLE_PATTERN.test(word) && !singularNouns.has(word)) ||
    (word.endsWith('s') && !word.endsWith('ss'))
  );
}

function lastWord(name: string): string {
  return (LAST_WORD_PATTERN.exec(name)?.groups?.word ?? name).toLowerCase();
}

function numberNamedAsList(node: typescript.Node): string | null {
  if (
    (!typescript.isParameter(node) &&
      !typescript.isPropertySignature(node) &&
      !typescript.isVariableDeclaration(node)) ||
    node.type?.kind !== typescript.SyntaxKind.NumberKeyword ||
    !typescript.isIdentifier(node.name) ||
    MEASURE_PATTERN.test(node.name.text)
  ) {
    return null;
  }
  const word = lastWord(node.name.text);
  const isList = word.endsWith('s') && !/(?:is|ss|us)$/u.test(word) && !measureWords.has(word);
  return isList ? node.name.text : null;
}
