import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { JsonRecord } from '#source/json-values';
import { MAXIMUM_FILE_LINE_COUNT } from '#source/checks/component-length-rules';
import { formatList } from '#source/checks/format-list';
import {
  configurationAt,
  inheritedLayers,
  mergedLists,
  mergedRecords,
} from '#source/checks/oxlint-layers';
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
const EXCEPTION_ROW_PATTERN = /^\|\s*`([^`]+)`\s*\|\s*([^|]*?)\s*\|\s*$/u;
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
  const configuration = configurationAt(configurationPath);
  if (configuration == null) {
    return [`${OXLINT_CONFIGURATION_PATH} is not plain JSON without comments`];
  }
  const layers = [inheritedLayers(configurationPath, configuration), [configuration]].flat();
  const rules = mergedRecords(layers, 'rules') ?? {};
  const exceptionsPath = join(root, LINT_EXCEPTIONS_PATH);
  const exceptionsText = existsSync(exceptionsPath) ? readFileSync(exceptionsPath, 'utf8') : '';
  return [
    categoryProblems(mergedRecords(layers, 'categories')),
    pluginProblems(mergedLists(layers, 'plugins')),
    magicNumberProblems(rules['no-magic-numbers']),
    maximumLineProblems(rules['max-lines']),
    disabledRuleProblems(
      disabledRuleNames(configuration),
      disabledRuleNames({ overrides: mergedLists(layers, 'overrides'), rules }),
      lintExceptionReasons(exceptionsText),
    ),
  ]
    .flat()
    .map((problem) => `${OXLINT_CONFIGURATION_PATH} ${problem}`);
}

function categoryProblems(categories: JsonRecord | null): ReadonlyArray<string> {
  if (categories == null) {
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

function disabledRuleNames({ overrides, rules }: JsonRecord): ReadonlySet<string> {
  const names = new Set<string>();
  const ruleSets = [[recordOrEmpty(rules)], overrideRules(overrides)].flat();
  for (const [name, value] of ruleSets.flatMap((ruleSet) => Object.entries(ruleSet))) {
    if (!isOff(value)) {
      continue;
    }
    names.add(name);
  }
  return names;
}

function disabledRuleProblems(
  ownDisabledRules: ReadonlySet<string>,
  disabledRules: ReadonlySet<string>,
  reasons: ReadonlyMap<string, string>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const name of ownDisabledRules) {
    if ((reasons.get(name) ?? '').length > 0) {
      continue;
    }
    problems.push(`rule ${name} is off without a reason in ${LINT_EXCEPTIONS_PATH}`);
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
    const [, rule, reason = ''] = EXCEPTION_ROW_PATTERN.exec(line.trim()) ?? [];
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
  const problems = [...magicNumberOptionProblems(options)];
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

function magicNumberOptionProblems(options: JsonRecord): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const [option, expected] of requiredMagicNumberOptions) {
    if (options[option] === expected) {
      continue;
    }
    problems.push(`no-magic-numbers must set ${option} to ${String(expected)}`);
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

function pluginProblems(plugins: ReadonlyArray<unknown> | null): ReadonlyArray<string> {
  if (plugins == null) {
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
