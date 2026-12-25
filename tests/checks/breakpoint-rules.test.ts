import { expect, test } from 'vitest';
import {
  breakpointFileProblems,
  breakpointNotationProblems,
} from '#source/checks/breakpoint-rules';

test('one style sheet holds every breakpoint', () => {
  const breakpoints = {
    filePath: 'breakpoints.css',
    text: '@custom-media --small-screen (width < 45rem);\n@custom-media --large-screen (width >= 45rem);\n',
  };
  const card = {
    filePath: 'Card.astro',
    text: '<p></p>\n<style>\n  @custom-media --card-screen (width < 30rem);\n</style>\n',
  };
  expect(breakpointFileProblems([breakpoints])).toStrictEqual([]);
  expect(breakpointFileProblems([breakpoints, card])).toStrictEqual([
    'breakpoints.css and Card.astro define breakpoints, keep every @custom-media in one style sheet',
  ]);
});

test('a breakpoint compares the size of the screen', () => {
  const style = [
    '@custom-media --small-screen (width < 45rem);',
    '@custom-media --large-screen (min-width: 45rem);',
    '@custom-media --card-layout (max-height: 30rem) and (orientation: landscape);',
    '',
  ].join('\n');
  expect(breakpointNotationProblems('breakpoints.css', style)).toStrictEqual([
    'breakpoints.css:2 limits a breakpoint with min-width, compare the size instead, as in (width >= 48rem)',
    'breakpoints.css:3 limits a breakpoint with max-height, compare the size instead, as in (width >= 48rem)',
  ]);
});
