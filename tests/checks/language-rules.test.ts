import { expect, test } from 'vitest';
import { languageProblems } from '#source/checks/language-rules';

test('code and docs are American English outside the copy file', () => {
  const portuguese = 'const botao = 1;\n';
  expect(languageProblems('source/button.ts', portuguese)).toStrictEqual([
    'source/button.ts uses the Portuguese word botao',
  ]);
  expect(languageProblems('source/button.ts', 'const posição = 1;\n')).toStrictEqual([
    'source/button.ts uses Portuguese outside source/copy.ts',
  ]);
  expect(languageProblems('source/copy.ts', 'const posição = 1;\n')).toStrictEqual([]);
  const stringsAndComments = [
    "const label = 'colour botão';",
    'const pattern = /colour/u;',
    `const template = \`\${'colour'} text\`;`,
    ["test('keeps the behav", "iour', () => {});"].join(''),
    'const ratio = total / count / 2;',
    '',
  ].join('\n');
  expect(languageProblems('source/label.ts', stringsAndComments)).toStrictEqual([
    'source/label.ts uses the British spelling behaviour',
  ]);
  const markdown = '# Notes\n\nUse `colour` in code. The grey box.\n\n```\nbotão\n```\n';
  expect(languageProblems('docs/notes.md', markdown)).toStrictEqual([
    'docs/notes.md uses the British spelling grey',
  ]);
  expect(languageProblems('docs/glossary.md', 'An `auction` is a leilão.\n')).toStrictEqual([]);
  expect(languageProblems('data.json', portuguese)).toStrictEqual([]);
});
