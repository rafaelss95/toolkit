import { expect, test } from 'vitest';
import { hexColorProblems } from '#source/checks/hex-color-rules';
import { defaultConfiguration } from '#source/configuration';

test('a hex color lives in a style sheet or in a folder the configuration frees', () => {
  const root = '/repository';
  const sourceTexts = [
    { filePath: '/repository/source/theme.ts', text: "const gold = '#ffd700';\n" },
    {
      filePath: '/repository/src/layouts/Base.astro',
      text: '<meta content="#b22222" name="theme-color">\n<input type="color" value="#ffffff">\n<p data-tint="#123456"></p>\n',
    },
    {
      filePath: '/repository/src/assets/palette/colors.ts',
      text: "  { color: '#f6891f', name: ColorName.ORANGE, number: 1 },\n",
    },
    { filePath: '/repository/src/styles/main.css', text: ':root { --gold: #ffd700; }\n' },
    { filePath: '/repository/tests/theme.test.ts', text: "const gold = '#ffd700';\n" },
  ];
  const settings = { ...defaultConfiguration(), hexColorIgnoredFolders: ['src/assets/palette/'] };
  expect(hexColorProblems(root, sourceTexts, settings)).toStrictEqual([
    'source/theme.ts:1 must not use a hex color literal, define a CSS custom property and read it with var()',
    'src/layouts/Base.astro:3 must not use a hex color literal, define a CSS custom property and read it with var()',
  ]);
});

test('a private member whose name reads as a hex color is no color', () => {
  const text = [
    'class Ring {',
    '  #face = 1;',
    '  turn(): string {',
    "    return this.#face === 1 ? '#fade' : '';",
    '  }',
    '}',
    '',
  ].join('\n');
  const sourceTexts = [{ filePath: '/repository/src/scripts/ring.ts', text }];
  expect(hexColorProblems('/repository', sourceTexts, defaultConfiguration())).toStrictEqual([
    'src/scripts/ring.ts:4 must not use a hex color literal, define a CSS custom property and read it with var()',
  ]);
});

test('a private member in a component is no color either', () => {
  const text = [
    '---',
    'class Ring {',
    '  #face = 1;',
    "  markup = '<script>const ring = 1;</script>';",
    "  opening = '<script>';",
    '  #bead = 1;',
    '}',
    '---',
    '<p style="color: #face">Ring</p>',
    '<script>',
    '  class Medal {',
    '    #dead = 1;',
    '  }',
    '</script>',
    '',
  ].join('\n');
  const sourceTexts = [{ filePath: '/repository/src/components/Ring.astro', text }];
  expect(hexColorProblems('/repository', sourceTexts, defaultConfiguration())).toStrictEqual([
    'src/components/Ring.astro:9 must not use a hex color literal, define a CSS custom property and read it with var()',
  ]);
});
