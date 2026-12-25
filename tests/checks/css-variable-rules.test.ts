import { expect, test } from 'vitest';
import { cssVariableProblems } from '#source/checks/css-variable-rules';

test('every custom property in use is declared', () => {
  const sourceTexts = [
    { filePath: 'base.css', text: ':root {\n  --color-gold: gold;\n}\n@property --angle {}\n' },
    {
      filePath: 'card.astro',
      text: '<div></div>\n<style>\n  .card { color: var(--color-gold); rotate: var(--angle); }\n  .glow { color: var(--color-glow); }\n</style>\n',
    },
    { filePath: 'motion.ts', text: "element.style.setProperty('--offset', '1rem');\n" },
    { filePath: 'notes.md', text: 'var(--color-red)\n' },
    {
      filePath: 'spin.css',
      text: '.spin {\n  rotate: var(--offset);\n  color: var(--color-red);\n}\n',
    },
  ];
  expect(cssVariableProblems(sourceTexts)).toStrictEqual([
    'card.astro:3 uses undefined CSS custom property --color-glow',
    'spin.css:3 uses undefined CSS custom property --color-red',
  ]);
});

test('a custom property that nothing reads is found', () => {
  const sourceTexts = [
    {
      filePath: 'base.css',
      text: ':root {\n  --gold: gold;\n  --paint-blue: blue;\n  --red: red;\n  --shine: 1;\n  --teal: teal;\n}\n.card { color: var(--gold); }\n',
    },
    {
      filePath: 'paint.ts',
      text: "element.style.color = 'var(--paint-' + name + ')';\nstyles.getPropertyValue('--shine');\n",
    },
    { filePath: 'docs/colors.md', text: 'Use `var(--red)`.\n' },
    { filePath: 'tests/paint.test.ts', text: "expect(color).toBe('var(--teal)');\n" },
    { filePath: 'tests/pages/shelf.css', text: '.shelf { --wood: brown; color: var(--wood); }\n' },
  ];
  expect(cssVariableProblems(sourceTexts)).toStrictEqual([
    'base.css declares --red and nothing reads it',
    'base.css declares --teal and nothing reads it',
  ]);
});
