import { expect, test } from 'vitest';
import { themeProblems } from '#source/checks/theme-rules';

const themeStyle = '[data-theme="dark"] .card { color: var(--white); }';

test('a component reads a token instead of styling a theme', () => {
  expect(
    themeProblems('Card.astro', `<p class="card"></p>\n<style>\n  ${themeStyle}\n</style>\n`),
  ).toEqual([
    'Card.astro styles a theme on its own, give the value a token with a side for each theme',
  ]);
});

test('the attribute in the markup and a global sheet pass', () => {
  expect(themeProblems('Layout.astro', '<body data-theme="light"></body>\n')).toEqual([]);
  expect(themeProblems('theme.css', themeStyle)).toEqual([]);
  expect(
    themeProblems('Toggle.astro', '<style>\n  [data-theme-toggle] { color: red; }\n</style>\n'),
  ).toEqual([]);
});
