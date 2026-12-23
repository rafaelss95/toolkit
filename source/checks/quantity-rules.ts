import typescript from 'typescript';
import { isNumericLiteralExpression } from '#source/checks/numeric-literals';

const DIGIT_PATTERN = /\d/u;
const VAGUE_START_PATTERN = /^(?:number|value)[A-Z]/u;
const WORD_PATTERN = /[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+|\d+/gu;
const lengthUnitWords = new Set<string>(['degrees', 'percent', 'pixels', 'rem']);
const lengthWords = new Set<string>([
  'breakpoint',
  'distance',
  'gap',
  'height',
  'margin',
  'offset',
  'padding',
  'radius',
  'size',
  'thickness',
  'width',
]);
const numberWords = new Set<string>([
  'billion',
  'digit',
  'eight',
  'eighteen',
  'eighty',
  'eleven',
  'fifteen',
  'fifty',
  'five',
  'forty',
  'four',
  'fourteen',
  'hundred',
  'million',
  'minus',
  'nine',
  'nineteen',
  'ninety',
  'number',
  'one',
  'point',
  'seven',
  'seventeen',
  'seventy',
  'six',
  'sixteen',
  'sixty',
  'ten',
  'thirteen',
  'thirty',
  'thousand',
  'three',
  'twelve',
  'twenty',
  'two',
  'value',
  'zero',
]);
const timeUnitWords = new Set<string>(['hours', 'milliseconds', 'minutes', 'seconds']);
const timeWords = new Set<string>([
  'delay',
  'duration',
  'hold',
  'interval',
  'pause',
  'stagger',
  'timeout',
  'wait',
]);

export function quantityNameProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const visit = (node: typescript.Node): void => {
    const name = numericConstantName(node);
    if (name != null) {
      problems.push(...nameProblems(filePath, name));
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function isDerivedFromValue(name: string, words: ReadonlyArray<string>): boolean {
  if (DIGIT_PATTERN.test(name) || VAGUE_START_PATTERN.test(name)) {
    return true;
  }
  return words.every((word) => numberWords.has(word));
}

function nameProblems(filePath: string, name: string): ReadonlyArray<string> {
  const words = nameWords(name);
  if (words.length === 0 || isDerivedFromValue(name, words)) {
    return [`${filePath} names the quantity ${name} after its value`];
  }
  const unit = unitWord(words);
  if (words.some((word) => timeWords.has(word)) && (unit == null || !timeUnitWords.has(unit))) {
    return [`${filePath} quantity ${name} does not name its time unit`];
  }
  if (words.some((word) => lengthWords.has(word)) && (unit == null || !lengthUnitWords.has(unit))) {
    return [`${filePath} quantity ${name} does not name its unit`];
  }
  return [];
}

function nameWords(name: string): ReadonlyArray<string> {
  const words: string[] = [];
  for (const [word] of name.matchAll(WORD_PATTERN)) {
    words.push(word.toLowerCase());
  }
  return words;
}

function numericConstantName(node: typescript.Node): string | null {
  if (!typescript.isVariableDeclaration(node) || !typescript.isIdentifier(node.name)) {
    return null;
  }
  const isConst =
    typescript.isVariableDeclarationList(node.parent) &&
    (node.parent.flags & typescript.NodeFlags.Const) !== 0;
  return isConst && isNumericLiteralExpression(node.initializer) ? node.name.text : null;
}

function unitWord(words: ReadonlyArray<string>): string | null {
  const unitIndex = words.lastIndexOf('in') + 1;
  if (unitIndex === 0) {
    return null;
  }
  return words[unitIndex] ?? null;
}
