import { expect, test } from 'vitest';
import { breakpointFileProblems, breakpointProblems } from '#source/checks/breakpoint-rules';

test('breakpoints use named custom media', () => {
  expect(breakpointProblems('style.css', '@media (--small-screen) {}\n')).toEqual([]);
  expect(
    breakpointProblems('style.css', '@custom-media --small-screen (max-width: 45rem);\n'),
  ).toEqual([]);
  expect(breakpointProblems('style.css', '@media (max-width: 45rem) {}\n')).toEqual([
    'style.css uses a raw width media query instead of a named @custom-media breakpoint',
  ]);
  expect(breakpointProblems('style.css', '@media (width >= 80rem) {}\n')).toEqual([
    'style.css uses a raw width media query instead of a named @custom-media breakpoint',
  ]);
});

test('one style sheet holds every breakpoint', () => {
  const breakpoints = {
    filePath: 'breakpoints.css',
    text: '@custom-media --small-screen (width < 45rem);\n@custom-media --large-screen (width >= 45rem);\n',
  };
  const card = {
    filePath: 'Card.astro',
    text: '<p></p>\n<style>\n  @custom-media --card-screen (width < 30rem);\n</style>\n',
  };
  expect(breakpointFileProblems([breakpoints])).toEqual([]);
  expect(breakpointFileProblems([breakpoints, card])).toEqual([
    'breakpoints.css and Card.astro define breakpoints, keep every @custom-media in one style sheet',
  ]);
});
