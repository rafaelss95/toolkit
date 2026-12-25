import { expect, test } from 'vitest';
import { formatterOptionProblems, formatterScriptProblems } from '#source/checks/formatter-rules';

const SETTLED_OPTIONS =
  '{ "ignorePatterns": ["*.astro", "*.css"], "objectWrap": "collapse", "singleQuote": true }';

test('both formatters write single quotes and collapse objects that fit', () => {
  expect(formatterOptionProblems('.oxfmtrc.json', SETTLED_OPTIONS)).toStrictEqual([]);
  expect(formatterOptionProblems('.prettierrc.json', SETTLED_OPTIONS)).toStrictEqual([]);
  expect(formatterOptionProblems('.oxfmtrc.json', '{ "ignorePatterns": ["*.css"] }')).toStrictEqual(
    [
      '.oxfmtrc.json lets the formatter write double quotes',
      '.oxfmtrc.json lets the formatter keep an object wrapped the way it was typed',
      '.oxfmtrc.json lets the formatter change CSS blank lines',
    ],
  );
  expect(
    formatterOptionProblems(
      '.prettierrc.json',
      '{ "objectWrap": "preserve", "singleQuote": false }',
    ),
  ).toStrictEqual([
    '.prettierrc.json lets the formatter write double quotes',
    '.prettierrc.json lets the formatter keep an object wrapped the way it was typed',
  ]);
  expect(formatterOptionProblems('package.json', '{}')).toStrictEqual([]);
});

test('other files are left alone', () => {
  expect(formatterOptionProblems('package.json', '{}')).toStrictEqual([]);
  expect(formatterScriptProblems('tsconfig.json', '{}')).toStrictEqual([]);
});

test('a script of the package checks the format', () => {
  for (const command of ['toolkit check', 'node bin/toolkit.js check', 'toolkit format --check']) {
    expect(formatterScriptProblems('package.json', `{ "check": "${command}" }`)).toStrictEqual([]);
  }
  for (const command of ['toolkit format', 'toolkit lint']) {
    expect(formatterScriptProblems('package.json', `{ "check": "${command}" }`)).toStrictEqual([
      'package.json does not check the format, run toolkit check in a script',
    ]);
  }
});
