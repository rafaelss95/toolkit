import typescript from 'typescript';
import { isCopyFile } from '#source/checks/file-kinds';

const CLASS_ATTRIBUTE_PATTERN = /\bclass="([^"]*)"/gu;
const CLASS_SELECTOR_PATTERN = /(?:^|[^-\w])\.(-?[_a-z][\w-]*)/giu;
const SPACE_PATTERN = /\s+/u;
const WORD_CHANGE_PATTERN = /([a-z])([A-Z])/gu;
const WORD_GAP_PATTERN = /[^a-z]+/u;
const allowedNames = new Set<string>([
  'disabled',
  'node',
  'nodes',
  'none',
  'normal',
  'note',
  'notes',
  'notification',
  'notifications',
  'undefined',
  'unknown',
]);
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

export function polarityScriptProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  if (isCopyFile(filePath)) {
    return [];
  }
  const problems = new Set<string>();
  const visit = (node: typescript.Node): void => {
    const name = checkedName(node);
    if (name != null && isNegativeName(name)) {
      problems.add(negativeNameMessage(filePath, name));
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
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
  if (allowedNames.has(name.replaceAll('aria-', '').toLowerCase())) {
    return false;
  }
  const segments = nameSegments(name);
  return segments.some((segment, index) => {
    if (allowedNames.has(segment)) {
      return false;
    }
    if (segment === 'not' && segments[index + 1] === 'found') {
      return false;
    }
    return negativeWords.has(segment) || hasNegativePrefix(segment);
  });
}

function nameSegments(name: string): ReadonlyArray<string> {
  const segments: string[] = [];
  const spaced = name.replaceAll(WORD_CHANGE_PATTERN, '$1 $2').toLowerCase();
  for (const segment of spaced.split(WORD_GAP_PATTERN)) {
    if (segment.length === 0) {
      continue;
    }
    segments.push(segment);
  }
  return segments;
}

function negativeNameMessage(filePath: string, name: string): string {
  return `${filePath} uses the negative name ${name}`;
}
