import { expect, test } from 'vitest';
import {
  customPropertyOrderProblems,
  propertyOrderProblems,
  sortStyleOrder,
} from '#source/checks/css-order-rules';

test('custom properties are alphabetical', () => {
  const sorted = ':root {\n  --color-gold: gold;\n  --color-red: red;\n}\n';
  expect(customPropertyOrderProblems('style.css', sorted)).toEqual([]);
  const unsorted =
    ':root {\n  --color-red: red;\n  color: var(--color-red);\n  --color-gold: gold;\n}\n';
  expect(customPropertyOrderProblems('style.css', unsorted)).toEqual([
    'style.css custom properties are not alphabetical',
  ]);
});

test('a number inside a custom property name sorts as a number', () => {
  const sorted =
    ':root {\n  --space-2: 0.125rem;\n  --space-8: 0.5rem;\n  --space-10: 0.625rem;\n}\n';
  expect(customPropertyOrderProblems('style.css', sorted)).toEqual([]);
  const textOrder = ':root {\n  --space-10: 0.625rem;\n  --space-2: 0.125rem;\n}\n';
  expect(customPropertyOrderProblems('style.css', textOrder)).toEqual([
    'style.css custom properties are not alphabetical',
  ]);
});

test('properties are alphabetical only where the cascade stays the same', () => {
  const unsorted = '.card {\n  padding: 1rem;\n  gap: 1rem;\n}\n';
  expect(propertyOrderProblems('style.css', unsorted)).toEqual([
    'style.css properties are not in safe alphabetical order',
  ]);
  expect(sortStyleOrder(unsorted)).toBe('.card {\n  gap: 1rem;\n  padding: 1rem;\n}\n');
  const shorthand = '.card {\n  inset: 0;\n  bottom: 1rem;\n}\n';
  expect(propertyOrderProblems('style.css', shorthand)).toEqual([]);
  const repeated = '.card {\n  width: 1rem;\n  color: var(--a);\n  width: 2rem;\n}\n';
  expect(sortStyleOrder(repeated)).toBe(
    '.card {\n  color: var(--a);\n  width: 1rem;\n  width: 2rem;\n}\n',
  );
  const nested = '@media print {\n  .card {\n    top: 0;\n    left: 0;\n  }\n}\n/* end */\n';
  expect(sortStyleOrder(nested)).toBe(
    '@media print {\n  .card {\n    left: 0;\n    top: 0;\n  }\n}\n/* end */\n',
  );
  expect(sortStyleOrder(".card { content: 'b;a'; color: var(--x); }")).toBe(
    ".card { color: var(--x); content: 'b;a'; }",
  );
});

test('a nested rule keeps its place, and no declaration crosses it', () => {
  const nested = '.card {\n  width: 1rem;\n\n  a:hover {\n    top: 0;\n  }\n\n  color: red;\n}\n';
  expect(sortStyleOrder(nested)).toBe(nested);
  const rules = 'p:hover {\n  top: 0;\n}\n\na:hover {\n  top: 0;\n}\n';
  expect(sortStyleOrder(rules)).toBe(rules);
});
