import typescript from 'typescript';
import { isCopyFile } from '#source/checks/file-kinds';
import { descendants } from '#source/checks/syntax-tree';

const CLASS_ATTRIBUTE_PATTERN = /\bclass="([^"]*)"/gu;
const CLASS_SELECTOR_PATTERN = /(?:^|[^-\w])\.(-?[_a-z][\w-]*)/giu;
const SPACE_PATTERN = /\s+/u;
const WORD_CHANGE_PATTERN = /([a-z])([A-Z])/gu;
const WORD_GAP_PATTERN = /[^a-z]+/u;
const negativePrefixStems = new Map<string, ReadonlySet<string>>([
  [
    'dis',
    new Set<string>([
      'allow',
      'allowed',
      'appear',
      'appeared',
      'connect',
      'connected',
      'like',
      'miss',
      'missed',
    ]),
  ],
  [
    'un',
    new Set<string>([
      'able',
      'available',
      'checked',
      'expected',
      'finished',
      'seen',
      'selected',
      'set',
      'supported',
      'used',
    ]),
  ],
]);
const negativeWords = new Set<string>([
  'cannot',
  'hasno',
  'isnot',
  'isun',
  'no',
  'non',
  'nor',
  'not',
]);

export function polarityScriptProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  if (isCopyFile(source.fileName)) {
    return [];
  }
  const problems = new Set<string>();
  for (const node of descendants(source)) {
    const name = checkedName(node);
    if (name != null && isNegativeName(name)) {
      problems.add(negativeNameMessage(source.fileName, name));
    }
  }
  return [...problems];
}

export function polarityStyleProblems(filePath: string, text: string): ReadonlyArray<string> {
  const problems = new Set<string>();
  const names: string[] = [];
  for (const [, name = ''] of text.matchAll(CLASS_SELECTOR_PATTERN)) {
    names.push(name);
  }
  for (const [, value = ''] of text.matchAll(CLASS_ATTRIBUTE_PATTERN)) {
    names.push(...value.split(SPACE_PATTERN));
  }
  for (const name of names) {
    if (name.length === 0 || !isNegativeName(name)) {
      continue;
    }
    problems.add(negativeNameMessage(filePath, name));
  }
  return [...problems];
}

function checkedName(node: typescript.Node): string | null {
  if (typescript.isIdentifier(node) && !isMatcher(node) && !isCopyTextKey(node)) {
    return node.text;
  }
  if (
    typescript.isStringLiteral(node) &&
    typescript.isPropertyAssignment(node.parent) &&
    node.parent.name === node
  ) {
    return node.text;
  }
  return null;
}

function hasNegativePrefix(segment: string): boolean {
  for (const [prefix, stems] of negativePrefixStems) {
    if (segment.startsWith(prefix) && stems.has(segment.slice(prefix.length))) {
      return true;
    }
  }
  return false;
}

function isCopyTextKey(node: typescript.Identifier): boolean {
  const { parent } = node;
  if (!typescript.isPropertyAccessExpression(parent) || parent.name !== node) {
    return false;
  }
  const receiver = parent.expression;
  return (
    typescript.isPropertyAccessExpression(receiver) &&
    receiver.name.text === 'text' &&
    typescript.isIdentifier(receiver.expression) &&
    receiver.expression.text === 'copy'
  );
}

function isMatcher(node: typescript.Identifier): boolean {
  return (
    node.text === 'not' &&
    typescript.isPropertyAccessExpression(node.parent) &&
    node.parent.name === node
  );
}

function isNegativeName(name: string): boolean {
  return nameSegments(name).some((segment, index, segments) => {
    if (segment === 'not' && segments[index + 1] === 'found') {
      return false;
    }
    return negativeWords.has(segment) || hasNegativePrefix(segment);
  });
}

function nameSegments(name: string): ReadonlyArray<string> {
  return name
    .replaceAll(WORD_CHANGE_PATTERN, '$1 $2')
    .toLowerCase()
    .split(WORD_GAP_PATTERN)
    .filter((segment) => segment.length > 0);
}

function negativeNameMessage(filePath: string, name: string): string {
  return `${filePath} uses the negative name ${name}`;
}
