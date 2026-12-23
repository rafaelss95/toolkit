import { expect, test } from 'vitest';
import { oxlintConfigurationProblems } from '#source/checks/oxlint-rules';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const EXTRA_IGNORED_NUMBER = 2;
const LINE_LIMIT_COUNT = 400;
const magicNumberOptions = {
  detectObjects: false,
  ignore: [-1, 0, 1],
  ignoreArrayIndexes: true,
  ignoreClassFieldInitialValues: true,
  ignoreDefaultValues: true,
  ignoreEnums: true,
  ignoreNumericLiteralTypes: true,
  ignoreReadonlyClassProperties: true,
  ignoreTypeIndexes: true,
};
const validConfiguration = {
  categories: {
    correctness: 'error',
    pedantic: 'error',
    perf: 'error',
    style: 'error',
    suspicious: 'error',
  },
  plugins: ['eslint', 'import', 'jest', 'oxc', 'typescript', 'unicorn', 'vitest'],
  rules: Object.fromEntries<unknown>([
    ['max-lines', ['error', lineLimit(LINE_LIMIT_COUNT)]],
    ['no-magic-numbers', ['error', magicNumberOptions]],
    ['one-var', 'off'],
  ]),
};
const EXCEPTIONS =
  '| Rule | Reason |\n| --- | --- |\n| `one-var` | Each binding stays its own declaration. |\n';

test('the repository oxlint configuration keeps the recommended settings', () => {
  expect(oxlintConfigurationProblems(repositoryRoot())).toEqual([]);
});

test('a valid configuration with a documented exception passes', () => {
  expect(problems(validConfiguration)).toEqual([]);
});

test('a missing or commented configuration fails', () => {
  expect(oxlintConfigurationProblems(writeTree({}))).toEqual(['.oxlintrc.json is missing']);
  const commented = writeTree({ '.oxlintrc.json': ['{ /', '/ note\n}'].join('') });
  expect(oxlintConfigurationProblems(commented)).toEqual([
    '.oxlintrc.json is not plain JSON without comments',
  ]);
  expect(oxlintConfigurationProblems(writeTree({ '.oxlintrc.json': '[]' }))).toEqual([
    '.oxlintrc.json is not plain JSON without comments',
  ]);
});

test('categories and plugins stay on', () => {
  expect(
    problems({
      ...validConfiguration,
      categories: { ...validConfiguration.categories, perf: 'warn' },
    }),
  ).toEqual(['.oxlintrc.json category perf is not error']);
  expect(problems({ ...validConfiguration, categories: 'error', plugins: 'all' })).toEqual([
    '.oxlintrc.json recommended categories are missing',
    '.oxlintrc.json required plugins are missing',
  ]);
  expect(problems({ ...validConfiguration, plugins: ['eslint', 'import', 'jest', 'oxc'] })).toEqual(
    [
      '.oxlintrc.json plugin typescript is off',
      '.oxlintrc.json plugin unicorn is off',
      '.oxlintrc.json plugin vitest is off',
    ],
  );
});

test('magic numbers stay strict', () => {
  const loose = {
    ...magicNumberOptions,
    detectObjects: true,
    ignore: [-1, 0, 1, EXTRA_IGNORED_NUMBER],
    ignoreGlobalValues: true,
  };
  expect(problems(withRule('no-magic-numbers', ['error', loose]))).toEqual([
    '.oxlintrc.json no-magic-numbers must set detectObjects to false',
    '.oxlintrc.json no-magic-numbers ignore list must be -1, 0, or 1',
    '.oxlintrc.json no-magic-numbers enables ignoreGlobalValues',
  ]);
  expect(problems(withRule('no-magic-numbers', ['error']))).toEqual([
    '.oxlintrc.json no-magic-numbers is missing its options',
  ]);
  expect(problems(withRule('no-magic-numbers', 'warn'))).toEqual([
    '.oxlintrc.json no-magic-numbers is not an error',
  ]);
  expect(
    problems(
      withRule('no-magic-numbers', [
        'error',
        { ...magicNumberOptions, ignore: [0, 1, EXTRA_IGNORED_NUMBER] },
      ]),
    ),
  ).toEqual(['.oxlintrc.json no-magic-numbers ignore list must be -1, 0, or 1']);
});

test('files stay under the line limit', () => {
  expect(problems(withRule('max-lines', 'off'))).toEqual([
    '.oxlintrc.json max-lines must limit files to 400 lines',
    '.oxlintrc.json rule max-lines is off without a reason in docs/lint-exceptions.md',
  ]);
  const raisedLimit = ['error', lineLimit(LINE_LIMIT_COUNT + 1)];
  expect(problems(withRule('max-lines', raisedLimit))).toEqual([
    '.oxlintrc.json max-lines must limit files to 400 lines',
  ]);
});

test('every disabled rule has a reason and every reason names a disabled rule', () => {
  expect(
    problems({ ...validConfiguration, rules: { ...validConfiguration.rules, curly: ['off'] } }),
  ).toEqual(['.oxlintrc.json rule curly is off without a reason in docs/lint-exceptions.md']);
  expect(problems(withRule('one-var', 'error'))).toEqual([
    '.oxlintrc.json rule one-var has a reason in docs/lint-exceptions.md but is not off',
  ]);
  const overridden = {
    ...validConfiguration,
    overrides: [
      'ignored',
      { files: ['src/**'] },
      { files: ['src/**'], rules: { 'one-var': 'off', 'require-await': ['off'] } },
    ],
  };
  expect(problems(overridden)).toEqual([
    '.oxlintrc.json rule require-await is off without a reason in docs/lint-exceptions.md',
  ]);
  expect(problems({ ...validConfiguration, overrides: {} })).toEqual([]);
  const root = writeTree({ '.oxlintrc.json': JSON.stringify(validConfiguration) });
  expect(oxlintConfigurationProblems(root)).toEqual([
    '.oxlintrc.json rule one-var is off without a reason in docs/lint-exceptions.md',
  ]);
  const empty = writeTree({
    '.oxlintrc.json': JSON.stringify(validConfiguration),
    'docs/lint-exceptions.md': '| `one-var` |  |\n',
  });
  expect(oxlintConfigurationProblems(empty)).toEqual([
    '.oxlintrc.json rule one-var is off without a reason in docs/lint-exceptions.md',
  ]);
});

function problems(configuration: unknown): ReadonlyArray<string> {
  const root = writeTree({
    '.oxlintrc.json': JSON.stringify(configuration),
    'docs/lint-exceptions.md': EXCEPTIONS,
  });
  return oxlintConfigurationProblems(root);
}

function withRule(name: string, value: unknown): unknown {
  return { ...validConfiguration, rules: { ...validConfiguration.rules, [name]: value } };
}

function lineLimit(count: number): unknown {
  return Object.fromEntries<unknown>([['max', count]]);
}

test('the settings of an extended configuration count', () => {
  const root = writeTree({
    '.oxlintrc.json': JSON.stringify({ extends: ['./shared/oxlint.json'] }),
    'shared/base.json': JSON.stringify({ categories: validConfiguration.categories }),
    'shared/oxlint.json': JSON.stringify({
      extends: ['./base.json'],
      plugins: validConfiguration.plugins,
      rules: validConfiguration.rules,
    }),
  });
  expect(oxlintConfigurationProblems(root)).toEqual([]);
});

test('a reason goes when the project turns an inherited rule back on', () => {
  const root = writeTree({
    '.oxlintrc.json': JSON.stringify({ extends: ['./shared.json'], rules: { 'one-var': 'error' } }),
    'docs/lint-exceptions.md': EXCEPTIONS,
    'shared.json': JSON.stringify(validConfiguration),
  });
  expect(oxlintConfigurationProblems(root)).toEqual([
    '.oxlintrc.json rule one-var has a reason in docs/lint-exceptions.md but is not off',
  ]);
});

test('a project answers for what it changes over the extended configuration', () => {
  const root = writeTree({
    '.oxlintrc.json': JSON.stringify({
      categories: { perf: 'warn' },
      extends: ['./shared.json', './missing.json', 1],
      rules: { curly: 'off' },
    }),
    'docs/lint-exceptions.md': EXCEPTIONS,
    'shared.json': JSON.stringify(validConfiguration),
  });
  expect(oxlintConfigurationProblems(root)).toEqual([
    '.oxlintrc.json category perf is not error',
    '.oxlintrc.json rule curly is off without a reason in docs/lint-exceptions.md',
  ]);
});
