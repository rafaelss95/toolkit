import { readFileSync } from 'node:fs';
import { styleSections } from '#source/checks/astro-sections';
import { blankedStrings, splitTopLevel, withoutComments } from '#source/checks/css-text';
import { isAstroFile, isCssFile } from '#source/checks/file-kinds';
import { listFiles } from '#source/checks/files';

const CALL_PATTERN = /^(?<name>[\w-]*)\((?<content>[\s\S]*)\)$/u;
const comparisonNames = new Set<string>(['clamp', 'max', 'min']);
const DECLARATION_PATTERN = /(?<name>--[\w-]+)\s*:\s*(?<value>[^;{}]+)/gu;
const GROUP_START_PATTERN = /(?<name>[\w-]*)\(/gu;
const mathNames = new Set<string>(['', 'calc', 'clamp', 'max', 'min']);
const MEASURE_PATTERN = /^(?:[+-]?\d*\.?\d+(?:%|[a-z]+)|env\([^()]*\))$/iu;
const NUMBER_PATTERN = /^[+-]?\d*\.?\d+$/u;
const OTHER_TEXT = 'text';
const PRODUCT_PATTERN = /[()*/]/gu;
const SUM_PATTERN = /[()]|\s[+-]\s/gu;
const sumNames = new Set<string>(['', 'calc']);
let projectValues: VariableValues | null = null;

enum ValueKind {
  MEASURE = 'measure',
  NUMBER = 'number',
}

export function declaredVariables(style: string): VariableValues {
  const values = new Map<string, string[]>();
  for (const { groups } of withoutComments(blankedStrings(style)).matchAll(DECLARATION_PATTERN)) {
    const { name = '', value = '' } = groups ?? {};
    values.set(name, [values.get(name) ?? [], [value.trim()]].flat());
  }
  return values;
}

export function numbersBesideMeasures(
  value: string,
  variables: VariableValues,
): ReadonlyArray<string> {
  const numbers = new Set<string>();
  for (const operands of combinedOperands(value)) {
    const kinds = operands.map((operand) => valueKinds(operand, variables));
    if (!kinds.some((kind) => isMeasure(kind))) {
      continue;
    }
    for (const [index, operand] of operands.entries()) {
      if (kinds[index]?.has(ValueKind.NUMBER) !== true) {
        continue;
      }
      numbers.add(operand.trim());
    }
  }
  return [...numbers];
}

export function projectVariables(): VariableValues {
  if (projectValues == null) {
    const styles: string[] = [];
    for (const filePath of listFiles(process.cwd())) {
      if (!isAstroFile(filePath) && !isCssFile(filePath)) {
        continue;
      }
      const text = readFileSync(filePath, 'utf8');
      styles.push(...(isCssFile(filePath) ? [text] : styleSections(text)));
    }
    projectValues = declaredVariables(styles.join('\n'));
  }
  return projectValues;
}

function callParts(text: string): CallParts {
  const { content = '', name = OTHER_TEXT } = CALL_PATTERN.exec(text)?.groups ?? {};
  return { content, name };
}

function closingIndex(text: string, start: number): number {
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    depth += Number(text.charAt(index) === '(') - Number(text.charAt(index) === ')');
    if (depth === 0) {
      return index;
    }
  }
  return text.length;
}

function combinedOperands(value: string): ReadonlyArray<ReadonlyArray<string>> {
  const combinations: ReadonlyArray<string>[] = [];
  for (const { 0: start, groups, index } of value.matchAll(GROUP_START_PATTERN)) {
    const name = groups?.name ?? '';
    const contentStart = index + start.length;
    const content = value.slice(contentStart, closingIndex(value, contentStart - 1));
    if (sumNames.has(name)) {
      combinations.push(splitOutsideGroups(content, SUM_PATTERN));
    }
    if (comparisonNames.has(name)) {
      const compared = splitTopLevel(content);
      combinations.push(
        compared,
        ...compared.map((operand) => splitOutsideGroups(operand, SUM_PATTERN)),
      );
    }
  }
  return combinations;
}

function combinedKinds(kinds: ReadonlyArray<ReadonlySet<ValueKind>>): ReadonlySet<ValueKind> {
  return kinds.find((kind) => isMeasure(kind)) ?? joinedKinds(kinds);
}

function isMeasure(kinds: ReadonlySet<ValueKind>): boolean {
  return kinds.has(ValueKind.MEASURE) && !kinds.has(ValueKind.NUMBER);
}

function joinedKinds(kinds: ReadonlyArray<ReadonlySet<ValueKind>>): ReadonlySet<ValueKind> {
  const joined = new Set<ValueKind>();
  for (const kind of kinds.flatMap((group) => [...group])) {
    joined.add(kind);
  }
  return joined;
}

function kindOfLiteral(text: string): ValueKind | null {
  if (NUMBER_PATTERN.test(text)) {
    return ValueKind.NUMBER;
  }
  return MEASURE_PATTERN.test(text) ? ValueKind.MEASURE : null;
}

function multipliedKinds(kinds: ReadonlyArray<ReadonlySet<ValueKind>>): ReadonlySet<ValueKind> {
  const measureCount = kinds.filter((kind) => kind.has(ValueKind.MEASURE)).length;
  return measureCount > 1 || kinds.some((kind) => kind.size === 0)
    ? new Set()
    : combinedKinds(kinds);
}

function splitOutsideGroups(text: string, pattern: RegExp): ReadonlyArray<string> {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (const { 0: mark, index } of text.matchAll(pattern)) {
    if (mark === '(') {
      depth += 1;
    } else if (mark === ')') {
      depth -= 1;
    } else if (depth === 0) {
      parts.push(text.slice(start, index));
      start = index + mark.length;
    }
  }
  return [parts, [text.slice(start)]].flat();
}

function valueKinds(
  value: string,
  variables: VariableValues,
  readNames: ReadonlySet<string> = new Set(),
): ReadonlySet<ValueKind> {
  const text = value.trim();
  const literalKind = kindOfLiteral(text);
  if (literalKind != null) {
    return new Set([literalKind]);
  }
  const kindsOf = (parts: ReadonlyArray<string>): ReadonlyArray<ReadonlySet<ValueKind>> =>
    parts.map((part) => valueKinds(part, variables, readNames));
  const added = splitOutsideGroups(text, SUM_PATTERN);
  if (added.length > 1) {
    return combinedKinds(kindsOf(added));
  }
  const multiplied = splitOutsideGroups(text, PRODUCT_PATTERN);
  if (multiplied.length > 1) {
    return multipliedKinds(kindsOf(multiplied));
  }
  const { content, name } = callParts(text);
  if (name === 'var') {
    return variableKinds(content, variables, readNames);
  }
  return mathNames.has(name) ? combinedKinds(kindsOf(splitTopLevel(content))) : new Set();
}

function variableKinds(
  content: string,
  variables: VariableValues,
  readNames: ReadonlySet<string>,
): ReadonlySet<ValueKind> {
  const [name = '', ...fallbacks] = splitTopLevel(content);
  const plainName = name.trim();
  if (readNames.has(plainName)) {
    return new Set();
  }
  const values = [variables.get(plainName) ?? [], fallbacks.length === 1 ? fallbacks : []].flat();
  const nextNames = new Set([...readNames, plainName]);
  return joinedKinds(values.map((value) => valueKinds(value, variables, nextNames)));
}

type CallParts = { content: string; name: string };

export type VariableValues = ReadonlyMap<string, ReadonlyArray<string>>;
