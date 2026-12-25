import { expect, test } from 'vitest';
import { polarityScriptProblems, polarityStyleProblems } from '#source/checks/polarity-rules';
import { parsedSource } from '#source/checks/syntax-tree';

test('a name stays positive', () => {
  const source = parsedSource(
    'polarity.ts',
    [
      'const isHidden = false;',
      'const isNotVisible = true;',
      'const unseenCount = 0;',
      'const disallowed = [];',
      "const notFoundPage = 'page';",
      'const nodes = [];',
      "const options = { 'nonEmpty': 1, unknown: 2 };",
      'expect(value).not.toBe(1);',
      'copy.text.noResults;',
      '',
    ].join('\n'),
  );
  expect(polarityScriptProblems(source)).toStrictEqual([
    'polarity.ts uses the negative name isNotVisible',
    'polarity.ts uses the negative name unseenCount',
    'polarity.ts uses the negative name disallowed',
    'polarity.ts uses the negative name nonEmpty',
  ]);
  const copy = parsedSource('source/copy.ts', 'const isNotVisible = true;');
  expect(polarityScriptProblems(copy)).toStrictEqual([]);
});

test('a class name stays positive', () => {
  const style = '.card-hidden {}\n.no-sand {}\n.aria-disabled {}\n';
  expect(polarityStyleProblems('style.css', style)).toStrictEqual([
    'style.css uses the negative name no-sand',
  ]);
  const markup = '<div class="card   unselected-card"></div>\n';
  expect(polarityStyleProblems('page.astro', markup)).toStrictEqual([
    'page.astro uses the negative name unselected-card',
  ]);
});
