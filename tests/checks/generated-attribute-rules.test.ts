import { expect, test } from 'vitest';
import { generatedAttributeProblems } from '#source/checks/generated-attribute-rules';
import { git } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';

const CONFIGURATION_TEXT = JSON.stringify({
  generatedFiles: [
    { files: ['out/', 'public/menu.pdf', 'src/assets/pages/'], script: 'menu:build' },
  ],
});

function repositoryWith(files: Readonly<Record<string, string>>): string {
  const root = writeTree({
    '.gitignore': 'out\n',
    'toolkit.config.json': CONFIGURATION_TEXT,
    ...files,
  });
  git(root, ['init', '--quiet']);
  return root;
}

test('every file that a command makes is marked as generated', () => {
  expect(
    generatedAttributeProblems(repositoryWith({ 'tests/screenshots/phone/light-home.png': '' })),
  ).toStrictEqual([
    '.gitattributes does not mark public/menu.pdf as generated, add "public/menu.pdf -merge linguist-generated"',
    '.gitattributes does not mark src/assets/pages/ as generated, add "src/assets/pages/** -merge linguist-generated"',
    '.gitattributes does not mark tests/screenshots/ as generated, add "tests/screenshots/** -merge linguist-generated"',
  ]);
  const attributesText = [
    'public/menu.pdf -merge linguist-generated',
    'src/assets/pages/** -merge linguist-generated',
    '',
  ].join('\n');
  expect(
    generatedAttributeProblems(repositoryWith({ '.gitattributes': attributesText })),
  ).toStrictEqual([]);
});

test('a project that generates nothing needs no attribute', () => {
  expect(generatedAttributeProblems(writeTree({}))).toStrictEqual([]);
});
