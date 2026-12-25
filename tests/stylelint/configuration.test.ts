import { expect, test } from 'vitest';
import { stylelintConfiguration } from '#source/stylelint/configuration';
import { repositoryRoot } from '#tests/repository-root';
import { projectWarnings } from '#tests/stylelint/style-project';
import { writeTree } from '#tests/temporary-files';

async function ruleNames(path: string, text: string): Promise<ReadonlyArray<string>> {
  const warnings = await projectWarnings({ [path]: text });
  return warnings.map(({ rule }) => rule).toSorted();
}

test('a file without an object gets only the rules of the toolkit', () => {
  const { rules = {} } = stylelintConfiguration(writeTree({ '.stylelintrc.json': '[]' }));
  expect(Object.keys(rules).every((name) => name.startsWith('toolkit/'))).toBe(true);
});

test('a project without a file of its own gets the shared rules', () => {
  const { extends: shared } = stylelintConfiguration(writeTree({}));
  expect(shared).toStrictEqual([`${repositoryRoot()}/.stylelintrc.json`]);
});

test('the shared rules reject ids, important, named colors, and pixels', async () => {
  const style = '#card {\n  color: red !important;\n  width: 10px;\n}\n';
  await expect(ruleNames('src/styles/card.css', style)).resolves.toStrictEqual([
    'color-named',
    'declaration-no-important',
    'selector-max-id',
    'toolkit/values',
    'toolkit/values',
    'toolkit/values',
    'unit-allowed-list',
  ]);
});

test('only the reset may force hidden elements with important', async () => {
  const style = '[hidden] {\n  display: none !important;\n}\n';
  await expect(ruleNames('src/styles/reset.css', style)).resolves.toStrictEqual([]);
  await expect(ruleNames('src/styles/layout.css', style)).resolves.toStrictEqual([
    'declaration-no-important',
  ]);
});

test('a style never reverses the order of the markup', async () => {
  const style = '.card {\n  flex-direction: row-reverse;\n}\n';
  await expect(ruleNames('src/styles/card.css', style)).resolves.toStrictEqual([
    'declaration-property-value-disallowed-list',
  ]);
});

test.each([
  'align-items: flex-start',
  'border-block-end: none',
  'border-inline-start-style: none',
  'border-style: none',
  'border-top-style: none',
  'border-top: none',
  'flex: 1 1 0%',
  'justify-content: flex-end',
  'outline: none',
  'place-content: center flex-end',
  'text-align: left',
  'transition: background 0.2s',
])('the value of %s has one spelling only', async (declaration) => {
  const style = `.card {\n  ${declaration};\n}\n`;
  await expect(ruleNames('src/styles/card.css', style)).resolves.toContain(
    'declaration-property-value-disallowed-list',
  );
});

test.each([
  'background: var(--color-surface)',
  'flex-grow: 1',
  'inline-size: 100%',
  'padding-block-start: 1rem',
])('%s names a property that has another spelling', async (declaration) => {
  const style = `.card {\n  ${declaration};\n}\n`;
  await expect(ruleNames('src/styles/card.css', style)).resolves.toContain(
    'property-disallowed-list',
  );
});

test('a refused spelling is named with the ones that stay', async () => {
  const style = '.card {\n  align-items: flex-end;\n  flex-grow: 1;\n}\n';
  await expect(projectWarnings({ 'src/styles/card.css': style })).resolves.toStrictEqual([
    {
      line: 2,
      rule: 'declaration-property-value-disallowed-list',
      text: 'Write "align-items: flex-end" the one way: an alignment as start or end, a border or an outline that is gone as 0, flex as 1, auto, or none, a transition of background-color, and a direction in the order of the markup (declaration-property-value-disallowed-list)',
    },
    {
      line: 3,
      rule: 'property-disallowed-list',
      text: 'Write "flex-grow" the one way: background-color or background-image, the flex shorthand, height or width, and a side as bottom, left, right, or top (property-disallowed-list)',
    },
  ]);
});

test('the chosen spelling of each style passes', async () => {
  const style = [
    '.card {',
    '  align-items: start;',
    '  background-color: var(--color-surface);',
    '  border-top: 0;',
    '  flex: 1;',
    '  outline: 0;',
    '  padding-block: 1rem;',
    '  padding-top: 0;',
    '  text-align: end;',
    '  transition: background-color 0.2s;',
    '}',
    '',
  ].join('\n');
  const names = await ruleNames('src/styles/card.css', style);
  expect(names.filter((name) => name.endsWith('-disallowed-list'))).toStrictEqual([]);
});

test.each(['(max-width: 45rem)', '(min-width: 45rem)', '(width < 45rem)'])(
  'a media query with the raw width %s asks for a named breakpoint',
  async (condition) => {
    const style = `@media ${condition} {}\n`;
    await expect(projectWarnings({ 'src/styles/card.css': style })).resolves.toContainEqual({
      line: 1,
      rule: 'media-feature-name-disallowed-list',
      text: 'Use a named @custom-media breakpoint instead of a raw width (media-feature-name-disallowed-list)',
    });
  },
);

test('a named breakpoint and its definition hold no raw width', async () => {
  const style = '@custom-media --small (width < 45rem);\n@media (--small) {}\n';
  await expect(ruleNames('src/styles/card.css', style)).resolves.not.toContain(
    'media-feature-name-disallowed-list',
  );
});

test('the style block of an Astro component is linted too', async () => {
  const component = '---\n---\n<style>\n  .card {\n    color: red;\n  }\n</style>\n';
  await expect(ruleNames('src/components/Card.astro', component)).resolves.toStrictEqual([
    'color-named',
    'toolkit/values',
  ]);
});
