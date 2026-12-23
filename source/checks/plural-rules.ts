import typescript from 'typescript';
import { measureWords } from '#source/checks/measure-words';
import { descendants } from '#source/checks/syntax-tree';

const SINGULAR_ENDING_PATTERN = /(?:is|ss|us)$/u;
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
    const listedNumber = numberNamedAsList(node);
    if (listedNumber != null) {
      problems.push(`${filePath} names the number ${listedNumber} as a list, end it in Count`);
    }
    const listName = singularListName(node);
    if (listName == null) {
      continue;
    }
    problems.push(`${filePath} names the list ${listName} in the singular`);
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
  const isParticiple = PARTICIPLE_PATTERN.test(word) && !singularNouns.has(word);
  return collectiveWords.has(word) || isParticiple || (word.endsWith('s') && !word.endsWith('ss'));
}

function lastWord(name: string): string {
  return (LAST_WORD_PATTERN.exec(name)?.groups?.word ?? name).toLowerCase();
}

function numberNamedAsList(node: typescript.Node): string | null {
  const name = numberName(node);
  if (name == null || MEASURE_PATTERN.test(name)) {
    return null;
  }
  const word = lastWord(name);
  const isList =
    word.endsWith('s') && !SINGULAR_ENDING_PATTERN.test(word) && !measureWords.has(word);
  return isList ? name : null;
}

function numberName(node: typescript.Node): string | null {
  const isTyped =
    typescript.isParameter(node) ||
    typescript.isPropertySignature(node) ||
    typescript.isVariableDeclaration(node);
  if (!isTyped || node.type?.kind !== typescript.SyntaxKind.NumberKeyword) {
    return null;
  }
  return typescript.isIdentifier(node.name) ? node.name.text : null;
}

function singularListName(node: typescript.Node): string | null {
  if (!typescript.isVariableDeclaration(node) || !typescript.isIdentifier(node.name)) {
    return null;
  }
  const { initializer, name } = node;
  const isList = initializer != null && isCollection(initializer);
  return isList && !isPlural(name.text) ? name.text : null;
}
