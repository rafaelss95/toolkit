import { expect, test } from 'vitest';
import { ruleOrderProblems } from '#source/checks/rule-order-rules';

test('rules are alphabetical with their media queries inside them', () => {
  const sorted = [
    '@import "#styles/layout.css";\n@import "#styles/reset.css";',
    '/* note */',
    '.day2 {}',
    '.day2 .title {}',
    '.day:nth-child(2) {}',
    '.day:nth-child(10) {}',
    '.tab:hover:not(.active, :focus)::after {}',
    '.title {\n  gap: 1rem;\n\n  @media (--desktop-screen) {\n    padding: 1rem;\n  }\n\n  @media (--tablet-screen) {\n    gap: 2rem;\n  }\n}',
    '@keyframes fade {\n  from {\n    opacity: 0;\n  }\n}',
    '@keyframes rise {}',
  ].join('\n\n');
  expect(ruleOrderProblems('style.css', sorted)).toStrictEqual([]);
  expect(ruleOrderProblems('main.css', '@import "b.css";\n@import "a.css";\n')).toStrictEqual([
    'main.css imports are not alphabetical at @import "a.css"',
  ]);
  expect(ruleOrderProblems('style.css', '.title {}\n\n.card {}\n')).toStrictEqual([
    'style.css rules are not alphabetical at .card',
  ]);
  expect(ruleOrderProblems('style.css', '.day2 .title {}\n\n.day2 {}\n')).toStrictEqual([
    'style.css rules are not alphabetical at .day2',
  ]);
  expect(ruleOrderProblems('style.css', '.card {\n  .title {}\n\n  .body {}\n}\n')).toStrictEqual([
    'style.css rules are not alphabetical at .body',
  ]);
  expect(ruleOrderProblems('style.css', '@media print {\n  .card {}\n}\n')).toStrictEqual([
    'style.css has a top-level @media print, nest it in the rule it changes',
  ]);
  expect(ruleOrderProblems('style.css', '@keyframes rise {}\n\n.card {}\n')).toStrictEqual([
    'style.css rule .card comes after an at-rule',
  ]);
  expect(
    ruleOrderProblems('style.css', '@keyframes rise {}\n\n@keyframes fade {}\n'),
  ).toStrictEqual(['style.css at-rules are not alphabetical at @keyframes fade']);
});

test('media queries inside a rule are alphabetical and come after its nested rules', () => {
  expect(
    ruleOrderProblems(
      'style.css',
      '.card {\n  @media (--tablet-screen) {}\n\n  @media (--desktop-screen) {}\n}\n',
    ),
  ).toStrictEqual(['style.css at-rules are not alphabetical at @media (--desktop-screen)']);
  expect(
    ruleOrderProblems('style.css', '.card {\n  @media (--tablet-screen) {}\n\n  .title {}\n}\n'),
  ).toStrictEqual(['style.css rule .title comes after an at-rule']);
});

test('pseudo-classes chained on one selector are alphabetical', () => {
  expect(ruleOrderProblems('style.css', '.tab:not(.active):not(.action) {}\n')).toStrictEqual([
    'style.css pseudo-classes are not alphabetical at :not(.action)',
  ]);
  expect(ruleOrderProblems('style.css', '.tab:not(:active):hover .label {}\n')).toStrictEqual([
    'style.css pseudo-classes are not alphabetical at :hover',
  ]);
  expect(ruleOrderProblems('style.css', '.tab:is(.card:hover:active) {}\n')).toStrictEqual([
    'style.css pseudo-classes are not alphabetical at :active',
  ]);
});
