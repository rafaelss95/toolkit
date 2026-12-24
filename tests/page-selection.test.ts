import { expect, test } from 'vitest';
import type { NamedPage, PageSelection } from '#source/page-selection';
import { checkName, pageName, pageSelection } from '#source/page-selection';

const everyName = {
  checkNames: ['focus-ring', 'theme'],
  pages: [
    { name: null, path: '/' },
    { name: 'grape', path: '/grape' },
  ],
};

function chosenNames({
  checkNames,
  pages,
}: PageSelection<NamedPage>): ReadonlyArray<ReadonlyArray<string>> {
  return [[...checkNames], pages.map((page) => pageName(page))];
}

function focusRingProblems(): ReadonlyArray<string> {
  return [];
}

test('a check takes its name from its function', () => {
  expect(checkName(focusRingProblems)).toBe('focus-ring');
});

test('a run without names covers every check of every page', () => {
  const selection = pageSelection([], everyName);
  expect(chosenNames(selection)).toEqual([
    ['focus-ring', 'theme'],
    ['/', 'grape'],
  ]);
  expect(selection.problems).toEqual([]);
});

test('a page alone keeps every check, and a check alone keeps every page', () => {
  expect(chosenNames(pageSelection(['grape'], everyName))).toEqual([
    ['focus-ring', 'theme'],
    ['grape'],
  ]);
  expect(chosenNames(pageSelection(['theme'], everyName))).toEqual([['theme'], ['/', 'grape']]);
  expect(chosenNames(pageSelection(['theme', 'grape'], everyName))).toEqual([['theme'], ['grape']]);
});

test('a name of a page and of a check picks the check, and the path picks the page', () => {
  const { checkNames } = everyName;
  const pages = [
    { name: null, path: '/' },
    { name: 'theme', path: '/theme' },
  ];
  expect(chosenNames(pageSelection(['theme'], { checkNames, pages }))).toEqual([
    ['theme'],
    ['/', 'theme'],
  ]);
  expect(chosenNames(pageSelection(['/theme'], { checkNames, pages }))).toEqual([
    ['focus-ring', 'theme'],
    ['theme'],
  ]);
  expect(pageSelection(['vine'], { checkNames, pages }).problems).toEqual([
    'vine is not a page or a check, choose from /, /theme, focus-ring, theme',
  ]);
});

test('an unknown name is a problem that lists the ones that exist', () => {
  expect(pageSelection(['theme', 'vine'], everyName).problems).toEqual([
    'vine is not a page or a check, choose from /, grape, focus-ring, theme',
  ]);
});
