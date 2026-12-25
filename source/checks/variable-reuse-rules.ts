import { list, parse } from 'postcss';
import type { RootVariables } from '#source/checks/root-variables';
import { plainValue } from '#source/checks/css-text';
import { closestRule, startLineNumber } from '#source/checks/css-tree';
import { isOnRoot, projectRootVariables } from '#source/checks/root-variables';
import { tokenScales } from '#source/checks/token-value-rules';

const CALL_PATTERN = /^(?<name>clamp|max|min|var)\((?<content>.*)\)$/u;
const EASING_OR_GRADIENT_PATTERN =
  /^(?:cubic-bezier|linear|(?:repeating-)?(?:conic|linear|radial)-gradient)\(/u;
const LEAST_SHADOW_WORD_COUNT = 3;
const LINE_PATTERN = /^\S+ (?:dashed|dotted|double|solid) \S/u;
const SHADOW_PROPERTY_PATTERN = /^(?:(?:box|text)-shadow|--(?:[a-z-]+-)?shadow)$/u;
const SIZE_PATTERN = /^\d+$/u;

export function variableReuseProblems(
  filePath: string,
  style: string,
  project: RootVariables = projectRootVariables(),
): ReadonlyArray<string> {
  const problems = new Set<string>();
  parse(style).walkDecls((declaration) => {
    const { prop } = declaration;
    if (closestRule(declaration) == null || (prop.startsWith('--') && isOnRoot(declaration))) {
      return;
    }
    const place = `${filePath}:${String(startLineNumber(declaration))}`;
    const value = plainValue(declaration.value);
    const parts = layersAndWords(value);
    const operands = parts.flatMap((part) => callOperands(part));
    const written = [
      [parts, operands].flat().flatMap((text) => variablesOfMeaning(prop, text, project)),
      operands.flatMap((text) => variablesOfScale(prop, text, project)),
    ].flat();
    for (const { name, text } of written) {
      problems.add(`${place} writes ${text} in ${prop}, the value of ${name}, use var(${name})`);
    }
  });
  return [...problems];
}

function callOperands(text: string): ReadonlyArray<string> {
  const { content, name } = CALL_PATTERN.exec(text)?.groups ?? {};
  if (content == null) {
    return [];
  }
  const operands: string[] = [];
  for (const operand of list.comma(content).slice(Number(name === 'var'))) {
    operands.push(operand, ...callOperands(operand));
  }
  return operands;
}

function layersAndWords(value: string): ReadonlyArray<string> {
  const parts = [value];
  for (const layer of list.comma(value)) {
    parts.push(layer, ...list.space(layer));
  }
  return parts;
}

function variablesHolding(text: string, project: RootVariables): ReadonlyArray<HeldValue> {
  return [...project].flatMap(([name, value]) => (value === text ? [{ name, text }] : []));
}

function variablesOfMeaning(
  property: string,
  text: string,
  project: RootVariables,
): ReadonlyArray<HeldValue> {
  const hasMeaning =
    EASING_OR_GRADIENT_PATTERN.test(text) ||
    LINE_PATTERN.test(text) ||
    (SHADOW_PROPERTY_PATTERN.test(property) && list.space(text).length >= LEAST_SHADOW_WORD_COUNT);
  return hasMeaning ? variablesHolding(text, project) : [];
}

function variablesOfScale(
  property: string,
  text: string,
  project: RootVariables,
): ReadonlyArray<HeldValue> {
  const prefixes = tokenScales.flatMap(({ namePrefix, propertyPattern }) =>
    propertyPattern.test(property) ? [namePrefix] : [],
  );
  return variablesHolding(text, project).filter(({ name }) =>
    prefixes.some(
      (prefix) => name.startsWith(prefix) && SIZE_PATTERN.test(name.slice(prefix.length)),
    ),
  );
}

type HeldValue = { name: string; text: string };
