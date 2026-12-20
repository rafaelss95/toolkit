import { expect, test } from 'vitest';
import { hoverQueryProblems } from '#source/checks/hover-query-rules';

test('a hover that reaches touch screens is found once for each rule', () => {
  const style = [
    '.card:hover { color: red; opacity: 1; }',
    '@media (width >= 40rem) { .badge:hover .icon { color: red; } }',
  ].join('\n');
  const hint = 'outside (hover: hover), so a tap leaves a touch screen in that state';
  expect(hoverQueryProblems('card.css', style)).toEqual([
    `card.css:1 styles .card:hover ${hint}`,
    `card.css:2 styles .badge:hover .icon ${hint}`,
  ]);
});

test('a hover inside its query, a rule without hover, and the scrollbar pass', () => {
  const style = [
    '.card:hover { @media (hover: hover) { color: red; } @media (hover: none) { color: blue; } }',
    '@media (hover: hover) and (width >= 40rem) { .badge:hover { color: red; } }',
    '.card:not(:hover) { color: blue; }',
    '.card:not([aria-selected="true"], :hover) { color: blue; }',
    '::-webkit-scrollbar-thumb:hover { background: red; }',
  ].join('\n');
  expect(hoverQueryProblems('card.css', style)).toEqual([]);
});
