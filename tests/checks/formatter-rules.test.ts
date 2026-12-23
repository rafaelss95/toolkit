import { expect, test } from 'vitest';
import { formatterOptionProblems } from '#source/checks/formatter-rules';

const settledOptions = '{ "objectWrap": "collapse", "singleQuote": true }';

test('both formatters write single quotes and collapse objects that fit', () => {
  expect(formatterOptionProblems('.oxfmtrc.json', settledOptions)).toEqual([]);
  expect(formatterOptionProblems('.prettierrc.json', settledOptions)).toEqual([]);
  expect(formatterOptionProblems('.oxfmtrc.json', '{}')).toEqual([
    '.oxfmtrc.json lets the formatter write double quotes',
    '.oxfmtrc.json lets the formatter keep an object wrapped the way it was typed',
  ]);
  expect(
    formatterOptionProblems(
      '.prettierrc.json',
      '{ "objectWrap": "preserve", "singleQuote": false }',
    ),
  ).toEqual([
    '.prettierrc.json lets the formatter write double quotes',
    '.prettierrc.json lets the formatter keep an object wrapped the way it was typed',
  ]);
});

test('other files are left alone', () => {
  expect(formatterOptionProblems('package.json', '{}')).toEqual([]);
});
