import { expect, test } from 'vitest';
import { breakpointFileProblems } from '#source/checks/breakpoint-rules';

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
