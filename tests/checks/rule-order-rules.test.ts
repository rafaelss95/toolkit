import { expect, test } from 'vitest';
import { ruleOrderProblems } from '#source/checks/rule-order-rules';

const COMMENT_OPENING = ['/', '*'].join('');

test('rules are alphabetical with their media queries inside them', () => {
  const sorted = [
    '@import "#styles/layout.css";\n@import "#styles/reset.css";',
    `${COMMENT_OPENING} note */`,
    '.day2 {}',
    '.day2 .title {}',
    '.day:nth-child(2) {}',
    '.day:nth-child(10) {}',
    '.tab:hover:not(.active, :focus)::after {}',
    '.title {\n  gap: 1rem;\n\n  @media (--desktop-screen) {\n    padding: 1rem;\n  }\n\n  @media (--tablet-screen) {\n    gap: 2rem;\n  }\n}',
    '@keyframes fade {\n  from {\n    opacity: 0;\n  }\n}',
    '@keyframes rise {}',
    `${COMMENT_OPENING} open`,
  ].join('\n\n');
  expect(ruleOrderProblems('style.css', sorted)).toEqual([]);
  expect(ruleOrderProblems('main.css', '@import "b.css";\n@import "a.css";\n')).toEqual([
    'main.css imports are not alphabetical at @import "a.css"',
  ]);
  expect(ruleOrderProblems('style.css', '.title {}\n\n.card {}\n')).toEqual([
    'style.css rules are not alphabetical at .card',
  ]);
  expect(ruleOrderProblems('style.css', '.day2 .title {}\n\n.day2 {}\n')).toEqual([
    'style.css rules are not alphabetical at .day2',
  ]);
  expect(ruleOrderProblems('style.css', '.card {\n  .title {}\n\n  .body {}\n}\n')).toEqual([
    'style.css rules are not alphabetical at .body',
  ]);
  expect(ruleOrderProblems('style.css', '@media print {\n  .card {}\n}\n')).toEqual([
    'style.css has a top-level @media print, nest it in the rule it changes',
  ]);
  expect(ruleOrderProblems('style.css', '@keyframes rise {}\n\n.card {}\n')).toEqual([
    'style.css rule .card comes after an at-rule',
  ]);
  expect(ruleOrderProblems('style.css', '@keyframes rise {}\n\n@keyframes fade {}\n')).toEqual([
    'style.css at-rules are not alphabetical at @keyframes fade',
  ]);
});

test('media queries inside a rule are alphabetical and come after its nested rules', () => {
  expect(
    ruleOrderProblems(
      'style.css',
      '.card {\n  @media (--tablet-screen) {}\n\n  @media (--desktop-screen) {}\n}\n',
    ),
  ).toEqual(['style.css at-rules are not alphabetical at @media (--desktop-screen)']);
  expect(
    ruleOrderProblems('style.css', '.card {\n  @media (--tablet-screen) {}\n\n  .title {}\n}\n'),
  ).toEqual(['style.css rule .title comes after an at-rule']);
});

test('pseudo-classes chained on one selector are alphabetical', () => {
  expect(ruleOrderProblems('style.css', '.tab:not(.active):not(.action) {}\n')).toEqual([
    'style.css pseudo-classes are not alphabetical at :not(.action)',
  ]);
  expect(ruleOrderProblems('style.css', '.tab:not(:active):hover .label {}\n')).toEqual([
    'style.css pseudo-classes are not alphabetical at :hover',
  ]);
  expect(ruleOrderProblems('style.css', '.tab:is(.card:hover:active) {}\n')).toEqual([
    'style.css pseudo-classes are not alphabetical at :active',
  ]);
});
