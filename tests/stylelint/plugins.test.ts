import { expect, test } from 'vitest';
import { stylelintPluginRules, stylelintPlugins } from '#source/stylelint/plugins';
import { projectWarnings } from '#tests/stylelint/style-project';

test('every check of the toolkit has a rule name of its own', () => {
  expect(stylelintPlugins).toHaveLength(Object.keys(stylelintPluginRules).length);
});

test('a problem names its rule and the line of the style sheet', async () => {
  const style =
    '.card {\n  color: var(--text);\n  margin-top: 1rem;\n}\n\n.badge {\n  color: var(--text);\n}\n';
  await expect(projectWarnings({ 'src/styles/card.css': style })).resolves.toStrictEqual([
    {
      line: 1,
      rule: 'toolkit/margin',
      text: 'sets margin-top, space items with gap and center with margin-inline: auto (toolkit/margin)',
    },
    {
      line: 1,
      rule: 'toolkit/rule-order',
      text: 'rules are not alphabetical at .badge (toolkit/rule-order)',
    },
  ]);
});

test('a problem with a line of its own points at that line of the Astro file', async () => {
  const component = [
    '---',
    '---',
    '<div class="card"></div>',
    '<style>',
    '  .card {',
    '    color: var(--text);',
    '  }',
    '',
    '  :global(.page) .card {',
    '    gap: var(--space-16);',
    '  }',
    '</style>',
    '',
  ].join('\n');
  const warnings = await projectWarnings({ 'src/components/Card.astro': component });
  expect(warnings.filter(({ rule }) => rule === 'toolkit/global-escape')).toStrictEqual([
    {
      line: 9,
      rule: 'toolkit/global-escape',
      text: 'uses :global, read an inherited custom property or take a prop instead (toolkit/global-escape)',
    },
  ]);
});
