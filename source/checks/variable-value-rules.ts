import type { Declaration } from 'postcss';
import { parse } from 'postcss';
import type { VariableValues } from '#source/checks/variable-kinds';
import { animationKeywords } from '#source/checks/css-rules';
import { blankedStrings, splitTopLevel, withoutComments } from '#source/checks/css-text';
import { startLineNumber } from '#source/checks/css-tree';
import {
  declaredVariables,
  numbersBesideMeasures,
  projectVariables,
} from '#source/checks/variable-kinds';

const BARE_NAME_PATTERN = /(?<![\w-])--[a-z_][\w-]*(?![\w(-])/giu;
const CALL_PATTERN = /[\w-]*\([^()]*\)/gu;
const NAME_FUNCTION_PATTERN =
  /(?<![\w-])(?:anchor|anchor-size|color|inherit|palette-mix|style|var)\(\s*$/u;
const NAME_PROPERTY_PATTERN =
  /^(?:anchor-(?:name|scope)|animation-(?:name|timeline)|container(?:-name)?|counter-.+|font-palette|grid(?:-.+)?|page|position-(?:anchor|try.*)|(?:scroll|view)-timeline(?:-name)?|timeline-scope|transition-property|view-transition-.+|will-change)$/u;
const NUMBER_START_PATTERN = /^[\d.+-](?!-)/u;
const shorthandNames = new Set<string>(['animation', 'transition']);
const SPACE_PATTERN = /\s+/u;

export function variableValueProblems(
  filePath: string,
  style: string,
  project: VariableValues = projectVariables(),
): ReadonlyArray<string> {
  const variables = new Map([[...project], [...declaredVariables(style)]].flat());
  const problems: string[] = [];
  parse(style).walkDecls((declaration) => {
    const place = `${filePath}:${String(startLineNumber(declaration))}`;
    const { prop } = declaration;
    const value = withoutComments(blankedStrings(declaration.value));
    for (const name of bareNames(declaration, value)) {
      if (!variables.has(name)) {
        continue;
      }
      problems.push(
        `${place} writes ${name} in ${prop} without var(), which the browser drops, write var(${name})`,
      );
    }
    for (const operand of numbersBesideMeasures(value, variables)) {
      problems.push(
        `${place} adds or compares ${operand} in ${prop} with a value that has a unit, which the browser drops, write its 0 with a unit, as in 0rem`,
      );
    }
  });
  return problems;
}

function bareNames({ prop }: Declaration, value: string): ReadonlySet<string> {
  if (NAME_PROPERTY_PATTERN.test(prop)) {
    return new Set();
  }
  const firstNames = shorthandNames.has(prop) ? firstNamesOfLayers(value) : new Set<string>();
  const names = new Set<string>();
  for (const { 0: name, index } of value.matchAll(BARE_NAME_PATTERN)) {
    if (firstNames.has(name) || NAME_FUNCTION_PATTERN.test(value.slice(0, index))) {
      continue;
    }
    names.add(name);
  }
  return names;
}

function firstNamesOfLayers(value: string): ReadonlySet<string> {
  let text = value;
  while (text.search(CALL_PATTERN) >= 0) {
    text = text.replaceAll(CALL_PATTERN, '');
  }
  return new Set(
    splitTopLevel(text).flatMap(
      (layer) => layer.split(SPACE_PATTERN).find((word) => isLayerName(word)) ?? [],
    ),
  );
}

function isLayerName(word: string): boolean {
  return word.length > 0 && !animationKeywords.has(word) && !NUMBER_START_PATTERN.test(word);
}
