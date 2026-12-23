import { expect, test } from 'vitest';
import {
  blankLineAfterImportProblems,
  blankLineBetweenMemberProblems,
  blankLineInsideFunctionProblems,
  constGapProblems,
  formatterBlankLineProblems,
  stripBlankLines,
} from '#source/checks/blank-line-rules';

test('a blank line after imports is required', () => {
  const missing = 'import { a } from "a";\nconst b = a;\n';
  expect(blankLineAfterImportProblems('module.ts', missing)).toEqual([
    'module.ts must keep a blank line after the import block',
  ]);
  const kept = '"use strict";\nimport { a } from "a";\n\nconst b = a;\n';
  expect(blankLineAfterImportProblems('module.ts', kept)).toEqual([]);
  expect(blankLineAfterImportProblems('module.ts', 'import { a } from "a";')).toEqual([]);
  expect(blankLineAfterImportProblems('notes.md', missing)).toEqual([]);
  const astro = `---\n${missing}---\n<p>{b}</p>\n<script>\n${missing}</script>\n`;
  expect(blankLineAfterImportProblems('page.astro', astro)).toEqual([
    'page.astro must keep a blank line after the import block',
    'page.astro must keep a blank line after the import block',
  ]);
});

test('a blank line separates top level functions and object methods', () => {
  const text = [
    'function one() {}',
    'function other() {}',
    '',
    'function third() {}',
    'const value = 1;',
    'function fourth() {}',
    'const object = {',
    '  first() {},',
    '  second() {},',
    '  third: 1,',
    '  fourth() {},',
    '};',
    '',
  ].join('\n');
  expect(blankLineBetweenMemberProblems('members.ts', text)).toEqual([
    'members.ts must keep a blank line between one and other',
    'members.ts must keep a blank line between object methods',
  ]);
});

test('a function body has no blank line and the formatter strips it', () => {
  const text = [
    'function wrap() {',
    '  const first = 1;',
    '',
    '  const inner = () => {',
    '',
    '    return `line',
    '',
    'line`;',
    '  };',
    '  return first;',
    '}',
    '',
  ].join('\n');
  expect(blankLineInsideFunctionProblems('wrap.ts', text)).toEqual([
    'wrap.ts has a blank line inside a function at line 3',
    'wrap.ts has a blank line inside a function at line 5',
  ]);
  const stripped = stripBlankLines('wrap.ts', text);
  expect(blankLineInsideFunctionProblems('wrap.ts', stripped)).toEqual([]);
  expect(stripped).toContain('return `line\n\nline`;');
  const astro = `---\n${text}---\n<script>\n${text}</script>\n`;
  expect(
    blankLineInsideFunctionProblems('page.astro', stripBlankLines('page.astro', astro)),
  ).toEqual([]);
  expect(stripBlankLines('notes.md', text)).toBe(text);
});

test('const declarations have no blank line between them and the formatter strips it', () => {
  const text = [
    'export const shop = {',
    "  name: 'Fruit',",
    '} as const;',
    '',
    "export const ADDRESS = 'https://example.com';",
    '',
    '',
    'const TEXT = `one',
    '',
    'const other = 1;`;',
    '',
    'function open() {}',
    '',
  ].join('\n');
  expect(constGapProblems('shop.ts', text)).toEqual([
    'shop.ts has a blank line between const declarations at line 4',
    'shop.ts has a blank line between const declarations at line 6',
    'shop.ts has a blank line between const declarations at line 7',
  ]);
  const stripped = stripBlankLines('shop.ts', text);
  expect(constGapProblems('shop.ts', stripped)).toEqual([]);
  expect(stripped).toContain('} as const;\nexport const ADDRESS');
  expect(stripped).toContain('const TEXT = `one\n\nconst other = 1;`;\n\nfunction open() {}');
  const astro = `---\n${text}---\n<script>\n${text}</script>\n`;
  expect(constGapProblems('page.astro', stripBlankLines('page.astro', astro))).toEqual([]);
});

test('a blank line in a script of a component is named by its line in the file', () => {
  const component = [
    '---',
    'const one = 1;',
    '',
    'const other = 2;',
    '---',
    '<p>{one}</p>',
    '<script>',
    '  const third = 3;',
    '',
    '  const fourth = 4;',
    '  function open() {',
    '',
    '  }',
    '</script>',
    '',
  ].join('\n');
  expect(constGapProblems('Card.astro', component)).toEqual([
    'Card.astro has a blank line between const declarations at line 3',
    'Card.astro has a blank line between const declarations at line 9',
  ]);
  expect(blankLineInsideFunctionProblems('Card.astro', component)).toEqual([
    'Card.astro has a blank line inside a function at line 12',
  ]);
});

test('a const next to a comment, a let, or a function keeps its blank line', () => {
  const text = [
    'let count = 0;',
    '',
    'const one = 1;',
    '',
    '// The second one',
    'const other = 2;',
    '',
    'function open() {}',
    '',
    'const last = 3;',
    '',
  ].join('\n');
  expect(constGapProblems('gap.ts', text)).toEqual([]);
  expect(stripBlankLines('gap.ts', text)).toBe(text);
});

test('a group of tests keeps the blank lines between its tests and strips the ones inside them', () => {
  const text = [
    "test.describe('grapes', () => {",
    "  test.skip(isPhone, 'only on the desktop');",
    '',
    "  test('ripe', () => {",
    '    const grape = 1;',
    '',
    '    expect(grape).toBe(1);',
    '  });',
    '});',
    '',
  ].join('\n');
  const stripped = stripBlankLines('grapes.spec.ts', text);
  expect(stripped).toBe(text.replace('const grape = 1;\n\n', 'const grape = 1;\n'));
  expect(blankLineInsideFunctionProblems('grapes.spec.ts', stripped)).toEqual([]);
  const groups = [
    'function ripeGroup(): void {',
    "  describe.each([1])('ripe %i', () => {",
    "    test.skip(isPhone, 'only on the desktop');",
    '',
    "    test('ripe', () => {});",
    '  });',
    '}',
    '',
    "describe.each`grape\n  ripe`('tagged $grape', () => {",
    "  test.skip(isPhone, 'only on the desktop');",
    '',
    "  test('tagged', () => {});",
    '});',
    '',
    "suite('green', () => {",
    "  test.skip(isPhone, 'only on the desktop');",
    '',
    "  test('green', () => {});",
    '});',
    '',
  ].join('\n');
  expect(stripBlankLines('groups.spec.ts', groups)).toBe(groups);
});

test('the package scripts strip blank lines in check mode', () => {
  const scripts = '{ "format:check": "tsx scripts/strip-function-blank-lines.ts --check" }';
  expect(formatterBlankLineProblems('package.json', scripts)).toEqual([]);
  expect(formatterBlankLineProblems('package.json', '{}')).toEqual([
    'package.json does not check blank lines inside functions',
  ]);
  expect(formatterBlankLineProblems('tsconfig.json', '{}')).toEqual([]);
});
