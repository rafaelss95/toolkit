import { expect, test } from 'vitest';
import { themeProblems } from '#source/checks/theme-rules';

const THEME_STYLE = '[data-theme="dark"] .card { color: var(--white); }';

test('a component reads a token instead of styling a theme', () => {
  expect(
    themeProblems('Card.astro', `<p class="card"></p>\n<style>\n  ${THEME_STYLE}\n</style>\n`),
  ).toStrictEqual([
    'Card.astro styles a theme on its own, give the value a token with a side for each theme',
  ]);
});

test('the attribute in the markup and a global sheet pass', () => {
  expect(themeProblems('Layout.astro', '<body data-theme="light"></body>\n')).toStrictEqual([]);
  expect(themeProblems('theme.css', THEME_STYLE)).toStrictEqual([]);
  expect(
    themeProblems('Toggle.astro', '<style>\n  [data-theme-toggle] { color: red; }\n</style>\n'),
  ).toStrictEqual([]);
});
