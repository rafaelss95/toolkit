import { expect, test } from 'vitest';
import { hoverQueryProblems } from '#source/checks/hover-query-rules';

test('a hover that reaches touch screens is found once for each rule', () => {
  const style = [
    '.card:hover { color: red; opacity: 1; }',
    '@media (width >= 40rem) { .badge:hover .icon { color: red; } }',
    '@media not all and (hover: hover) { .cover:hover { color: red; } }',
    '@media ((hover: hover) and (width >= 40rem)) or ((height >= 40rem) and (width >= 60rem)) { .lid:hover { color: red; } }',
    '@media (hover: hover), (width >= 40rem) { .drawer:hover { color: red; } }',
  ].join('\n');
  const hint = 'outside (hover: hover), so a tap leaves a touch screen in that state';
  expect(hoverQueryProblems('card.css', style)).toStrictEqual([
    `card.css:1 styles .card:hover ${hint}`,
    `card.css:2 styles .badge:hover .icon ${hint}`,
    `card.css:3 styles .cover:hover ${hint}`,
    `card.css:4 styles .lid:hover ${hint}`,
    `card.css:5 styles .drawer:hover ${hint}`,
  ]);
});

test('a hover inside its query, a rule without hover, and the scrollbar pass', () => {
  const style = [
    '.card:hover { @media (hover: hover) { color: red; } @media (hover: none) { color: blue; } }',
    '@media (hover: hover) and (width >= 40rem) { .badge:hover { color: red; } }',
    '@media screen and (hover: hover) and (not (width >= 40rem)) { .cover:hover { color: red; } }',
    '@media ((hover: hover) and (not (width >= 40rem))) { .lid:hover { color: red; } }',
    '@media ((width >= 40rem) or (height >= 40rem)) and (hover: hover) { .drawer:hover { color: red; } }',
    '.card:not(:hover) { color: blue; }',
    '.card:not([aria-selected="true"], :hover) { color: blue; }',
    '::-webkit-scrollbar-thumb:hover { background: red; }',
  ].join('\n');
  expect(hoverQueryProblems('card.css', style)).toStrictEqual([]);
});
