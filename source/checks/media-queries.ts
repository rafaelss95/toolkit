import { readFileSync } from 'node:fs';
import { splitTopLevel } from '#source/checks/css-text';
import { isCssFile } from '#source/checks/file-kinds';
import { listFiles } from '#source/checks/files';

const largestSampleInRem = 1000;
const remInPixels = 16;
const sampleOffsetInRem = 0.001;
const conditionPattern = /\(([^()]*)\)/gu;
const customMediaNamePattern = /--[\w-]+/gu;
const customMediaPattern = /@custom-media\s+(--[\w-]+)\s+([^;]+);/gu;
const featurePattern = /^([a-z-]+)(?:\s*:\s*([\w-]+))?$/u;
const limitPattern = /^(max|min)-(height|width)\s*:\s*([\d.]+)(em|px|rem)$/u;
const negationPattern = /^not\s+/u;
const onlyPattern = /^only\s+/u;
const rangePattern = /^(height|width)\s*(<=|>=|<|>)\s*([\d.]+)(em|px|rem)$/u;
const sizeFeatureNames = new Set<string>(['height', 'orientation', 'width']);
const booleanFeatureValue = 'true';
const otherFeatureValue = '';
let projectDefinitions: ReadonlyMap<string, string> | null = null;

export function customMediaDefinitions(text: string): ReadonlyMap<string, string> {
  const definitions = new Map<string, string>();
  for (const [, name = '', query = ''] of text.matchAll(customMediaPattern)) {
    definitions.set(name, query.trim());
  }
  return definitions;
}

export function mediaConditionsOverlap(
  one: ReadonlyArray<string>,
  other: ReadonlyArray<string>,
  definitions: ReadonlyMap<string, string>,
): boolean {
  const conditions = [one, other].flat();
  return samples(expandedText(conditions, definitions)).some((sample) =>
    conditions.every((condition) => matchesList(condition, sample, definitions)),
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
  return Array.from(text.matchAll(conditionPattern), ([, inner = '']) => inner.trim());
}

function expandedText(
  conditions: ReadonlyArray<string>,
  definitions: ReadonlyMap<string, string>,
): string {
  const parts = [...conditions];
  const seen = new Set<string>();
  for (const part of parts) {
    for (const [name] of part.matchAll(customMediaNamePattern)) {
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
    const [, name = '', value = booleanFeatureValue] = featurePattern.exec(inner) ?? [];
    if (name.length === 0 || sizeFeatureNames.has(name)) {
      continue;
    }
    const values = valuesByName.get(name) ?? new Set<string>([otherFeatureValue]);
    values.add(value);
    valuesByName.set(name, values);
  }
  return [...valuesByName].reduce<ReadonlyArray<ReadonlyMap<string, string>>>(
    (accumulator, [name, values]) =>
      accumulator.flatMap((features) =>
        Array.from(values, (value) => new Map(features).set(name, value)),
      ),
    [new Map()],
  );
}

function lengthSamples(text: string, dimension: string): ReadonlyArray<number> {
  const lengths = new Set<number>([0, largestSampleInRem]);
  for (const inner of conditionTexts(text)) {
    const size = sizeCondition(inner);
    if (size?.dimension !== dimension) {
      continue;
    }
    lengths.add(size.limitInRem - sampleOffsetInRem);
    lengths.add(size.limitInRem);
    lengths.add(size.limitInRem + sampleOffsetInRem);
  }
  return [...lengths];
}

function lengthInRem(length: string, unit: string): number {
  return unit === 'px' ? Number(length) / remInPixels : Number(length);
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
  const [, name = '', value = booleanFeatureValue] = featurePattern.exec(inner) ?? [];
  if (name === 'orientation') {
    return (value === 'portrait') === sample.height >= sample.width;
  }
  return sample.features.get(name) === value;
}

function matchesList(
  list: string,
  sample: MediaSample,
  definitions: ReadonlyMap<string, string>,
): boolean {
  return splitTopLevel(list).some((query) => {
    const words = query.trim().replace(onlyPattern, '');
    const isNegated = negationPattern.test(words);
    const isMatch = words
      .replace(negationPattern, '')
      .split(/\s+and\s+/u)
      .every((condition) => matchesCondition(condition.trim(), sample, definitions));
    return isNegated !== isMatch;
  });
}

function samples(text: string): ReadonlyArray<MediaSample> {
  const widths = lengthSamples(text, 'width');
  const heights = lengthSamples(text, 'height');
  const result: MediaSample[] = [];
  for (const features of featureSamples(text)) {
    for (const width of widths) {
      for (const height of heights) {
        result.push({ features, height, width });
      }
    }
  }
  return result;
}

function sizeCondition(inner: string): SizeCondition | null {
  return rangeCondition(inner) ?? limitCondition(inner);
}

function rangeCondition(inner: string): SizeCondition | null {
  const [, rangeDimension, operator = '', rangeLength = '', rangeUnit = ''] =
    rangePattern.exec(inner) ?? [];
  if (rangeDimension == null) {
    return null;
  }
  return { dimension: rangeDimension, limitInRem: lengthInRem(rangeLength, rangeUnit), operator };
}

function limitCondition(inner: string): SizeCondition | null {
  const [, bound, limitDimension = '', limitLength = '', limitUnit = ''] =
    limitPattern.exec(inner) ?? [];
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
