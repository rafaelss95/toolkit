import { expect, test } from 'vitest';
import {
  blankLineAfterImportProblems,
  blankLineBetweenMemberProblems,
  blankLineInsideFunctionProblems,
  formatterBlankLineProblems,
  stripBlankLinesInsideFunctions,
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
  const stripped = stripBlankLinesInsideFunctions('wrap.ts', text);
  expect(blankLineInsideFunctionProblems('wrap.ts', stripped)).toEqual([]);
  expect(stripped).toContain('return `line\n\nline`;');
  const astro = `---\n${text}---\n<script>\n${text}</script>\n`;
  expect(
    blankLineInsideFunctionProblems(
      'page.astro',
      stripBlankLinesInsideFunctions('page.astro', astro),
    ),
  ).toEqual([]);
  expect(stripBlankLinesInsideFunctions('notes.md', text)).toBe(text);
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
  const stripped = stripBlankLinesInsideFunctions('grapes.spec.ts', text);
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
  expect(stripBlankLinesInsideFunctions('groups.spec.ts', groups)).toBe(groups);
});

test('the package scripts strip blank lines in check mode', () => {
  const scripts = '{ "format:check": "tsx scripts/strip-function-blank-lines.ts --check" }';
  expect(formatterBlankLineProblems('package.json', scripts)).toEqual([]);
  expect(formatterBlankLineProblems('package.json', '{}')).toEqual([
    'package.json does not check blank lines inside functions',
  ]);
  expect(formatterBlankLineProblems('tsconfig.json', '{}')).toEqual([]);
});
