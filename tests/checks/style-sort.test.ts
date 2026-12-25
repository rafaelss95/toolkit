import { expect, test } from 'vitest';
import { withStyles } from '#source/checks/astro-sections';
import { sortedStyle } from '#source/checks/style-sort';

test('rules are alphabetical, with the at-rules after them, also inside a rule', () => {
  const unsorted = [
    '@import "a.css";',
    '',
    '.vine {',
    '  @media (--phone) {',
    '    gap: 1rem;',
    '  }',
    '',
    '  &:hover {',
    '    top: 0;',
    '    color: red;',
    '  }',
    '}',
    '',
    '@font-face {',
    '  src: url("grape.woff2");',
    '}',
    '',
    '.grape {',
    '  color: red;',
    '}',
  ];
  const sorted = [
    '@import "a.css";',
    '',
    '.grape {',
    '  color: red;',
    '}',
    '',
    '.vine {',
    '  &:hover {',
    '    color: red;',
    '    top: 0;',
    '  }',
    '',
    '  @media (--phone) {',
    '    gap: 1rem;',
    '  }',
    '}',
    '',
    '@font-face {',
    '  src: url("grape.woff2");',
    '}',
  ];
  expect(sortedStyle(unsorted.join('\n'))).toBe(sorted.join('\n'));
});

test('a declaration without its last semicolon gets one before it moves', () => {
  expect(sortedStyle('.vine { top: 0; color: red }')).toBe('.vine { color: red; top: 0; }');
});

test('an escaped quote in a selector does not start a string', () => {
  const text = `.vine\\' {\n  top: 0;\n  color: red;\n}\n\n.grape\\' {\n  top: 0;\n}\n`;
  expect(sortedStyle(text)).toBe(
    `.grape\\' {\n  top: 0;\n}\n\n.vine\\' {\n  color: red;\n  top: 0;\n}\n`,
  );
});

test('a property written for an old browser or in capitals stays where it is', () => {
  for (const text of [
    '.vine { *zoom: 1; color: red; }',
    '.vine { _height: 1px; color: red; }',
    '.vine { color: red; COLOR: blue; }',
  ]) {
    expect(sortedStyle(text)).toBe(text);
  }
});

test('the steps of an animation keep their order', () => {
  const steps = '  to {\n    opacity: 0;\n  }\n\n  from {\n    opacity: 1;\n  }\n';
  const text = `@keyframes sway {\n${steps}}\n`;
  expect(sortedStyle(text)).toBe(text);
});

test('a style with a layer or a comment stays, since its order has a meaning', () => {
  const rules = '.vine {\n  top: 0;\n  color: red;\n}\n\n.grape {\n  top: 0;\n}\n';
  const comment = ['/', '* first *', '/'].join('');
  const styles = [`@layer base, theme;\n\n${rules}`, `${comment}\n${rules}`];
  expect(styles.map((style) => sortedStyle(style))).toStrictEqual(styles);
});

test('only the style blocks of a component change', () => {
  const markup = '<p>top: 0; color: red;</p>\n';
  const text = `${markup}<style>\n  p {\n    top: 0;\n    color: red;\n  }\n</style>\n`;
  expect(withStyles(text, sortedStyle)).toBe(
    `${markup}<style>\n  p {\n    color: red;\n    top: 0;\n  }\n</style>\n`,
  );
});
