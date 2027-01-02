import { readFileSync } from 'node:fs';
import { list } from 'postcss';
import { numberFrom } from '#helpers/parsed-number.js';
import { isCssFile } from '#source/checks/file-kinds';
import { listFiles } from '#source/checks/files';

const AND_PATTERN = /\s+and\s+/u;
const LARGEST_SAMPLE_IN_REM = 1000;
const REM_IN_PIXELS = 16;
const SAMPLE_OFFSET_IN_REM = 0.001;
const CONDITION_PATTERN = /\(([^()]*)\)/gu;
const CUSTOM_MEDIA_NAME_PATTERN = /--[\w-]+/gu;
const CUSTOM_MEDIA_PATTERN = /@custom-media\s+(--[\w-]+)\s+([^;]+);/gu;
const FEATURE_PATTERN = /^([a-z-]+)(?:\s*:\s*([\w-]+))?$/u;
const LIMIT_PATTERN = /^(max|min)-(height|width)\s*:\s*(\d*\.?\d+)(em|px|rem)$/u;
const NEGATION_PATTERN = /^not\s+/u;
const ONLY_PATTERN = /^only\s+/u;
const RANGE_PATTERN = /^(height|width)\s*(<=|>=|<|>)\s*(\d*\.?\d+)(em|px|rem)$/u;
const sizeFeatureNames = new Set<string>(['height', 'orientation', 'width']);
const BOOLEAN_FEATURE_VALUE = 'true';
const OTHER_FEATURE_VALUE = '';
let projectDefinitions: ReadonlyMap<string, string> | null = null;

export function customMediaDefinitions(text: string): ReadonlyMap<string, string> {
  const definitions = new Map<string, string>();
  for (const [, name = '', query = ''] of text.matchAll(CUSTOM_MEDIA_PATTERN)) {
    definitions.set(name, query.trim());
  }
  return definitions;
}

export function mediaConditionsOverlap(
  conditions: ReadonlyArray<string>,
  otherConditions: ReadonlyArray<string>,
  definitions: ReadonlyMap<string, string>,
): boolean {
  const allConditions = [conditions, otherConditions].flat();
  return samples(expandedText(allConditions, definitions)).some((sample) =>
    allConditions.every((condition) => matchesList(condition, sample, definitions)),
  );
}

export function projectCustomMedia(): ReadonlyMap<string, string> {
  if (projectDefinitions == null) {
    const styles: string[] = [];
    for (const filePath of listFiles(process.cwd())) {
      if (!isCssFile(filePath)) {
        continue;
      }
      styles.push(readFileSync(filePath, 'utf8'));
    }
    projectDefinitions = customMediaDefinitions(styles.join('\n'));
  }
  return projectDefinitions;
}

function compared(value: number, operator: string, limit: number): boolean {
  switch (operator) {
    case '<':
      return value < limit;
    case '<=':
      return value <= limit;
    case '>':
      return value > limit;
    case '>=':
      return value >= limit;
  }
  return false;
}

function conditionTexts(text: string): ReadonlyArray<string> {
  return Array.from(text.matchAll(CONDITION_PATTERN), ([, inner = '']) => inner.trim());
}

function expandedText(
  conditions: ReadonlyArray<string>,
  definitions: ReadonlyMap<string, string>,
): string {
  const parts = [...conditions];
  const seen = new Set<string>();
  for (const part of parts) {
    for (const [name] of part.matchAll(CUSTOM_MEDIA_NAME_PATTERN)) {
      const definition = definitions.get(name);
      if (definition == null || seen.has(name)) {
        continue;
      }
      seen.add(name);
      parts.push(definition);
    }
  }
  return parts.join('\n');
}

function featureSamples(text: string): ReadonlyArray<ReadonlyMap<string, string>> {
  const valuesByName = new Map<string, Set<string>>();
  for (const inner of conditionTexts(text)) {
    const [, name = '', value = BOOLEAN_FEATURE_VALUE] = FEATURE_PATTERN.exec(inner) ?? [];
    if (name.length === 0 || sizeFeatureNames.has(name)) {
      continue;
    }
    const values = valuesByName.get(name) ?? new Set<string>([OTHER_FEATURE_VALUE]);
    values.add(value);
    valuesByName.set(name, values);
  }
  let combinations: ReadonlyArray<Map<string, string>> = [new Map<string, string>()];
  for (const [name, values] of valuesByName) {
    combinations = combinations.flatMap((features) =>
      Array.from(values, (value) => new Map(features).set(name, value)),
    );
  }
  return combinations;
}

function lengthSamples(text: string, dimension: string): ReadonlyArray<number> {
  const lengths = new Set<number>([0, LARGEST_SAMPLE_IN_REM]);
  for (const inner of conditionTexts(text)) {
    const size = sizeCondition(inner);
    if (size?.dimension !== dimension) {
      continue;
    }
    lengths.add(size.limitInRem - SAMPLE_OFFSET_IN_REM);
    lengths.add(size.limitInRem);
    lengths.add(size.limitInRem + SAMPLE_OFFSET_IN_REM);
  }
  return [...lengths];
}

function lengthInRem(length: string, unit: string): number {
  return unit === 'px' ? numberFrom(length) / REM_IN_PIXELS : numberFrom(length);
}

function matchesCondition(
  condition: string,
  sample: MediaSample,
  definitions: ReadonlyMap<string, string>,
): boolean {
  if (!condition.startsWith('(')) {
    return condition !== 'print';
  }
  const inner = condition.slice(1, -1).trim();
  const definition = definitions.get(inner);
  if (inner.startsWith('--')) {
    return definition == null || matchesList(definition, sample, definitions);
  }
  const size = sizeCondition(inner);
  if (size != null) {
    const sampleLength = size.dimension === 'height' ? sample.height : sample.width;
    return compared(sampleLength, size.operator, size.limitInRem);
  }
  const [, name = '', value = BOOLEAN_FEATURE_VALUE] = FEATURE_PATTERN.exec(inner) ?? [];
  if (name === 'orientation') {
    return (value === 'portrait') === sample.height >= sample.width;
  }
  return sample.features.get(name) === value;
}

function matchesList(
  queries: string,
  sample: MediaSample,
  definitions: ReadonlyMap<string, string>,
): boolean {
  return list.comma(queries).some((query) => {
    const words = query.replace(ONLY_PATTERN, '');
    const isNegated = NEGATION_PATTERN.test(words);
    const isMatch = words
      .replace(NEGATION_PATTERN, '')
      .split(AND_PATTERN)
      .every((condition) => matchesCondition(condition.trim(), sample, definitions));
    return isNegated !== isMatch;
  });
}

function samples(text: string): ReadonlyArray<MediaSample> {
  const widths = lengthSamples(text, 'width');
  const heights = lengthSamples(text, 'height');
  const mediaSamples: MediaSample[] = [];
  for (const features of featureSamples(text)) {
    for (const width of widths) {
      for (const height of heights) {
        mediaSamples.push({ features, height, width });
      }
    }
  }
  return mediaSamples;
}

function sizeCondition(inner: string): SizeCondition | null {
  return rangeCondition(inner) ?? limitCondition(inner);
}

function rangeCondition(inner: string): SizeCondition | null {
  const [, rangeDimension, operator = '', rangeLength = '', rangeUnit = ''] =
    RANGE_PATTERN.exec(inner) ?? [];
  if (rangeDimension == null) {
    return null;
  }
  return { dimension: rangeDimension, limitInRem: lengthInRem(rangeLength, rangeUnit), operator };
}

function limitCondition(inner: string): SizeCondition | null {
  const [, bound, limitDimension = '', limitLength = '', limitUnit = ''] =
    LIMIT_PATTERN.exec(inner) ?? [];
  if (bound == null) {
    return null;
  }
  return {
    dimension: limitDimension,
    limitInRem: lengthInRem(limitLength, limitUnit),
    operator: bound === 'min' ? '>=' : '<=',
  };
}

type MediaSample = { features: ReadonlyMap<string, string>; height: number; width: number };

type SizeCondition = { dimension: string; limitInRem: number; operator: string };
