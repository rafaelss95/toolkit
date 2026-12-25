import { expect, test } from 'vitest';
import { blankLineBetweenMemberProblems, stripBlankLines } from '#source/checks/blank-line-rules';
import { parsedSource } from '#source/checks/syntax-tree';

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
  expect(blankLineBetweenMemberProblems(parsedSource('members.ts', text))).toStrictEqual([
    'members.ts must keep a blank line between one and other',
    'members.ts must keep a blank line between first and second',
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
  const stripped = text.replace('1;\n\n', '1;\n').replace('{\n\n', '{\n');
  expect(stripBlankLines('wrap.ts', text)).toBe(stripped);
  expect(stripBlankLines('page.astro', componentWith(text))).toBe(componentWith(stripped));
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
  const stripped = text.replace('as const;\n\n', 'as const;\n').replace("';\n\n\n", "';\n");
  expect(stripBlankLines('shop.ts', text)).toBe(stripped);
  expect(stripBlankLines('page.astro', componentWith(text))).toBe(componentWith(stripped));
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

function componentWith(script: string): string {
  return `---\n${script}---\n<script>\n${script}</script>\n`;
}
