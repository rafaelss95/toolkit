import { expect, test } from 'vitest';
import { propertyOrderProblems } from '#source/checks/css-order-rules';

const PROBLEM = 'style.css properties are not in safe alphabetical order';

test('properties are alphabetical only where the cascade stays the same', () => {
  for (const style of [
    '.card { gap: 1rem; padding: 1rem; }',
    '.card { inset: 0; bottom: 1rem; }',
    '.card { color: var(--a); width: 1rem; width: 2rem; }',
    ".card { color: var(--x); content: 'b;a'; }",
  ]) {
    expect(propertyOrderProblems('style.css', style)).toStrictEqual([]);
  }
  for (const style of [
    '.card { padding: 1rem; gap: 1rem; }',
    '.card { width: 1rem; color: var(--a); width: 2rem; }',
    '@media print { .card { top: 0; left: 0; } }',
  ]) {
    expect(propertyOrderProblems('style.css', style)).toStrictEqual([PROBLEM]);
  }
});

test('custom properties are alphabetical across a block', () => {
  const sorted = ':root { --color-gold: gold; --color-red: red; }';
  expect(propertyOrderProblems('style.css', sorted)).toStrictEqual([]);
  const unsorted =
    ':root { --color-red: red; color: var(--a); color: var(--b); --color-gold: gold; }';
  expect(propertyOrderProblems('style.css', unsorted)).toStrictEqual([PROBLEM]);
});

test('a number inside a custom property name sorts as a number', () => {
  const sorted = ':root { --space-2: 0.125rem; --space-8: 0.5rem; --space-10: 0.625rem; }';
  expect(propertyOrderProblems('style.css', sorted)).toStrictEqual([]);
  const textOrder = ':root { --space-10: 0.625rem; --space-2: 0.125rem; }';
  expect(propertyOrderProblems('style.css', textOrder)).toStrictEqual([PROBLEM]);
});

test('a nested rule keeps its place, and no declaration crosses it', () => {
  const nested = '.card {\n  width: 1rem;\n\n  a:hover {\n    top: 0;\n  }\n\n  color: red;\n}\n';
  expect(propertyOrderProblems('style.css', nested)).toStrictEqual([]);
  const rules = 'p:hover {\n  top: 0;\n}\n\na:hover {\n  top: 0;\n}\n';
  expect(propertyOrderProblems('style.css', rules)).toStrictEqual([]);
});
