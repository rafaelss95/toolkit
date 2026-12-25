import { expect, test } from 'vitest';
import type { NamedPage, PageSelection } from '#source/page-selection';
import { checkName, pageName, pageSelection } from '#source/page-selection';

const everyName = {
  checkNames: ['focus-ring', 'theme'],
  pages: [
    { name: null, path: '/' },
    { name: 'grape', path: '/grape' },
  ],
  skippedChecks: {},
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
  const { checkNames, skippedChecks } = everyName;
  const pages = [
    { name: null, path: '/' },
    { name: 'theme', path: '/theme' },
  ];
  expect(chosenNames(pageSelection(['theme'], { checkNames, pages, skippedChecks }))).toEqual([
    ['theme'],
    ['/', 'theme'],
  ]);
  expect(chosenNames(pageSelection(['/theme'], { checkNames, pages, skippedChecks }))).toEqual([
    ['focus-ring', 'theme'],
    ['theme'],
  ]);
  expect(pageSelection(['vine'], { checkNames, pages, skippedChecks }).problems).toEqual([
    'vine is not a page or a check, choose from /, /theme, focus-ring, theme',
  ]);
});

test('an unknown name is a problem that lists the ones that exist', () => {
  expect(pageSelection(['theme', 'vine'], everyName).problems).toEqual([
    'vine is not a page or a check, choose from /, grape, focus-ring, theme',
  ]);
});

test('a check that the project leaves out only runs when the command names it', () => {
  const names = { ...everyName, skippedChecks: { theme: 'the shop has one theme' } };
  expect(chosenNames(pageSelection([], names))).toEqual([['focus-ring'], ['/', 'grape']]);
  expect(chosenNames(pageSelection(['theme'], names))).toEqual([['theme'], ['/', 'grape']]);
  expect(pageSelection([], names).problems).toEqual([]);
});

test('a check left out without a reason, or one that does not exist, is a problem', () => {
  const skippedChecks = { theme: ' ', vine: 'it is ripe' };
  expect(pageSelection([], { ...everyName, skippedChecks }).problems).toEqual([
    'skippedPageChecks leaves out theme without a reason, write why',
    'skippedPageChecks names vine, which is not a check',
  ]);
});
