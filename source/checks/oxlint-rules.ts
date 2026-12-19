import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { JsonRecord } from '#source/json-values';
import { MAXIMUM_FILE_LINE_COUNT } from '#source/checks/component-length-rules';
import { formatList } from '#source/checks/format-list';
import { isRecord } from '#source/json-values';

const LINT_EXCEPTIONS_PATH = 'docs/lint-exceptions.md';
const OXLINT_CONFIGURATION_PATH = '.oxlintrc.json';
const allowedMagicNumberIgnoreOptions = new Set<string>([
  'ignore',
  'ignoreArrayIndexes',
  'ignoreClassFieldInitialValues',
  'ignoreDefaultValues',
  'ignoreEnums',
  'ignoreNumericLiteralTypes',
  'ignoreReadonlyClassProperties',
  'ignoreTypeIndexes',
]);
const exceptionRowPattern = /^\|\s*`([^`]+)`\s*\|\s*([^|]*?)\s*\|\s*$/u;
const ignoredMagicNumbers = [-1, 0, 1] as const;
const recommendedCategories = ['correctness', 'pedantic', 'perf', 'style', 'suspicious'] as const;
const requiredMagicNumberOptions = new Map<string, boolean>([
  ['detectObjects', false],
  ['ignoreArrayIndexes', true],
  ['ignoreClassFieldInitialValues', true],
  ['ignoreDefaultValues', true],
  ['ignoreEnums', true],
  ['ignoreNumericLiteralTypes', true],
  ['ignoreReadonlyClassProperties', true],
  ['ignoreTypeIndexes', true],
]);
const requiredPlugins = [
  'eslint',
  'import',
  'jest',
  'oxc',
  'typescript',
  'unicorn',
  'vitest',
] as const;

export function oxlintConfigurationProblems(root: string): ReadonlyArray<string> {
  const configurationPath = join(root, OXLINT_CONFIGURATION_PATH);
  if (!existsSync(configurationPath)) {
    return [`${OXLINT_CONFIGURATION_PATH} is missing`];
  }
  const configuration = parsedRecord(readFileSync(configurationPath, 'utf8'));
  if (configuration == null) {
    return [`${OXLINT_CONFIGURATION_PATH} is not plain JSON without comments`];
  }
  const rules = recordOrEmpty(configuration.rules);
  const exceptionsPath = join(root, LINT_EXCEPTIONS_PATH);
  const exceptionsText = existsSync(exceptionsPath) ? readFileSync(exceptionsPath, 'utf8') : '';
  return [
    categoryProblems(configuration.categories),
    pluginProblems(configuration.plugins),
    magicNumberProblems(rules['no-magic-numbers']),
    maximumLineProblems(rules['max-lines']),
    disabledRuleProblems(
      [rules, overrideRules(configuration.overrides)].flat(),
      lintExceptionReasons(exceptionsText),
    ),
  ]
    .flat()
    .map((problem) => `${OXLINT_CONFIGURATION_PATH} ${problem}`);
}

function categoryProblems(categories: unknown): ReadonlyArray<string> {
  if (!isRecord(categories)) {
    return ['recommended categories are missing'];
  }
  const problems: string[] = [];
  for (const category of recommendedCategories) {
    if (categories[category] === 'error') {
      continue;
    }
    problems.push(`category ${category} is not error`);
  }
  return problems;
}

function disabledRuleProblems(
  ruleSets: ReadonlyArray<JsonRecord>,
  reasons: ReadonlyMap<string, string>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const disabledRules = new Set<string>();
  for (const [name, value] of ruleSets.flatMap((ruleSet) => Object.entries(ruleSet))) {
    if (!isOff(value) || disabledRules.has(name)) {
      continue;
    }
    disabledRules.add(name);
    if ((reasons.get(name) ?? '').length === 0) {
      problems.push(`rule ${name} is off without a reason in ${LINT_EXCEPTIONS_PATH}`);
    }
  }
  for (const name of reasons.keys()) {
    if (disabledRules.has(name)) {
      continue;
    }
    problems.push(`rule ${name} has a reason in ${LINT_EXCEPTIONS_PATH} but is not off`);
  }
  return problems;
}

function isOff(value: unknown): boolean {
  const [severity] = Array.isArray(value) ? (value as ReadonlyArray<unknown>) : [value];
  return severity === 'off';
}

function isSameNumberList(values: unknown, expected: ReadonlyArray<number>): boolean {
  if (!Array.isArray(values) || values.length !== expected.length) {
    return false;
  }
  const sortedValues = values.map(Number).toSorted((one, other) => one - other);
  return expected.every((value, index) => sortedValues[index] === value);
}

function lintExceptionReasons(text: string): ReadonlyMap<string, string> {
  const reasons = new Map<string, string>();
  for (const line of text.split('\n')) {
    const [, rule, reason = ''] = exceptionRowPattern.exec(line.trim()) ?? [];
    if (rule != null) {
      reasons.set(rule, reason);
    }
  }
  return reasons;
}

function magicNumberProblems(rule: unknown): ReadonlyArray<string> {
  const [severity, options] = Array.isArray(rule) ? (rule as ReadonlyArray<unknown>) : [];
  if (severity !== 'error') {
    return ['no-magic-numbers is not an error'];
  }
  if (!isRecord(options)) {
    return ['no-magic-numbers is missing its options'];
  }
  const problems: string[] = [];
  for (const [option, expected] of requiredMagicNumberOptions) {
    if (options[option] === expected) {
      continue;
    }
    problems.push(`no-magic-numbers must set ${option} to ${String(expected)}`);
  }
  if (!isSameNumberList(options.ignore, ignoredMagicNumbers)) {
    problems.push(
      `no-magic-numbers ignore list must be ${formatList(ignoredMagicNumbers.map(String))}`,
    );
  }
  for (const [option, value] of Object.entries(options)) {
    if (
      !option.startsWith('ignore') ||
      allowedMagicNumberIgnoreOptions.has(option) ||
      value !== true
    ) {
      continue;
    }
    problems.push(`no-magic-numbers enables ${option}`);
  }
  return problems;
}

function maximumLineProblems(rule: unknown): ReadonlyArray<string> {
  const [severity, options] = Array.isArray(rule) ? (rule as ReadonlyArray<unknown>) : [];
  if (severity !== 'error' || !isRecord(options) || options.max !== MAXIMUM_FILE_LINE_COUNT) {
    return [`max-lines must limit files to ${String(MAXIMUM_FILE_LINE_COUNT)} lines`];
  }
  return [];
}

function overrideRules(overrides: unknown): ReadonlyArray<JsonRecord> {
  if (!Array.isArray(overrides)) {
    return [];
  }
  const ruleSets: JsonRecord[] = [];
  for (const override of overrides as ReadonlyArray<unknown>) {
    if (!isRecord(override)) {
      continue;
    }
    ruleSets.push(recordOrEmpty(override.rules));
  }
  return ruleSets;
}

function parsedRecord(text: string): JsonRecord | null {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function pluginProblems(plugins: unknown): ReadonlyArray<string> {
  if (!Array.isArray(plugins)) {
    return ['required plugins are missing'];
  }
  const problems: string[] = [];
  for (const plugin of requiredPlugins) {
    if (plugins.includes(plugin)) {
      continue;
    }
    problems.push(`plugin ${plugin} is off`);
  }
  return problems;
}

function recordOrEmpty(value: unknown): JsonRecord {
  return isRecord(value) ? value : {};
}
