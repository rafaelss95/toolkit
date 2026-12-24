import type typescript from 'typescript';
import { nameWords } from '#source/checks/name-words';
import { isNumericLiteralExpression } from '#source/checks/numeric-literals';
import { descendants, isConst, isNamedVariable } from '#source/checks/syntax-tree';

const DIGIT_PATTERN = /\d/u;
const VAGUE_START_PATTERN = /^(?:number|value)[A-Z]/u;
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

export function quantityNameProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  return descendants(source).flatMap((node) =>
    isNamedVariable(node) && isConst(node) && isNumericLiteralExpression(node.initializer)
      ? nameProblems(source.fileName, node.name.text)
      : [],
  );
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

function unitWord(words: ReadonlyArray<string>): string | null {
  const unitIndex = words.lastIndexOf('in') + 1;
  if (unitIndex === 0) {
    return null;
  }
  return words[unitIndex] ?? null;
}
