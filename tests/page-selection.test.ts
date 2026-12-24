import { expect, test } from 'vitest';
import { checkName, pageSelection } from '#source/page-selection';

const everyName = { checkNames: ['focus-ring', 'theme'], pageNames: ['/', 'grape'] };

function focusRingProblems(): ReadonlyArray<string> {
  return [];
}

test('a check takes its name from its function', () => {
  expect(checkName(focusRingProblems)).toBe('focus-ring');
});

test('a run without names covers every check of every page', () => {
  const { checkNames, pageNames, problems } = pageSelection([], everyName);
  expect([[...checkNames], [...pageNames], problems]).toEqual([
    ['focus-ring', 'theme'],
    ['/', 'grape'],
    [],
  ]);
});

test('a page alone keeps every check, and a check alone keeps every page', () => {
  const page = pageSelection(['grape'], everyName);
  expect([[...page.checkNames], [...page.pageNames]]).toEqual([['focus-ring', 'theme'], ['grape']]);
  const check = pageSelection(['theme'], everyName);
  expect([[...check.checkNames], [...check.pageNames]]).toEqual([['theme'], ['/', 'grape']]);
  const both = pageSelection(['theme', 'grape'], everyName);
  expect([[...both.checkNames], [...both.pageNames]]).toEqual([['theme'], ['grape']]);
});

test('an unknown name is a problem that lists the ones that exist', () => {
  expect(pageSelection(['theme', 'vine'], everyName).problems).toEqual([
    'vine is not a page or a check, choose from /, grape, focus-ring, theme',
  ]);
});
