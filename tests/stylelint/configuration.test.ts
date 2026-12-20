import { expect, test } from 'vitest';
import { stylelintConfiguration } from '#source/stylelint/configuration';
import { repositoryRoot } from '#tests/repository-root';
import { projectWarnings } from '#tests/stylelint/style-project';
import { writeTree } from '#tests/temporary-files';

async function ruleNames(path: string, text: string): Promise<ReadonlyArray<string>> {
  const warnings = await projectWarnings({ [path]: text });
  return warnings.map(({ rule }) => rule).toSorted();
}

test('the configuration adds the rules of the toolkit to the shared file', () => {
  const { plugins, rules = {} } = stylelintConfiguration(repositoryRoot());
  expect(plugins).toHaveLength(Object.keys(rules).filter((name) => name.includes('/')).length);
  expect(rules['declaration-no-important']).toBe(true);
  expect(rules['toolkit/margin']).toBe(true);
});

test('a file without an object gets only the rules of the toolkit', () => {
  const { rules = {} } = stylelintConfiguration(writeTree({ '.stylelintrc.json': '[]' }));
  expect(Object.keys(rules).every((name) => name.startsWith('toolkit/'))).toBe(true);
});

test('a project without a file of its own gets the shared rules', () => {
  const { extends: shared } = stylelintConfiguration(writeTree({}));
  expect(shared).toEqual([`${repositoryRoot()}/.stylelintrc.json`]);
});

test('the shared rules reject ids, important, named colors, and pixels', async () => {
  const style = '#card {\n  color: red !important;\n  width: 10px;\n}\n';
  await expect(ruleNames('src/styles/card.css', style)).resolves.toEqual([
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
  await expect(ruleNames('src/styles/reset.css', style)).resolves.toEqual([]);
  await expect(ruleNames('src/styles/layout.css', style)).resolves.toEqual([
    'declaration-no-important',
  ]);
});

test('a style never reverses the order of the markup', async () => {
  const style = '.card {\n  flex-direction: row-reverse;\n}\n';
  await expect(ruleNames('src/styles/card.css', style)).resolves.toEqual([
    'declaration-property-value-disallowed-list',
  ]);
});

test('the style block of an Astro component is linted too', async () => {
  const component = '---\n---\n<style>\n  .card {\n    color: red;\n  }\n</style>\n';
  await expect(ruleNames('src/components/Card.astro', component)).resolves.toEqual([
    'color-named',
    'toolkit/values',
  ]);
});
