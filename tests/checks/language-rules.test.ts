import { expect, test } from 'vitest';
import { languageProblems } from '#source/checks/language-rules';

const interpolation = ['$', "{'colour'}"].join('');

test('code and docs are American English outside the copy file', () => {
  const portuguese = 'const botao = 1;\n';
  expect(languageProblems('source/button.ts', portuguese)).toEqual([
    'source/button.ts uses the Portuguese word botao',
  ]);
  expect(languageProblems('source/button.ts', 'const posição = 1;\n')).toEqual([
    'source/button.ts uses Portuguese outside source/copy.ts',
  ]);
  expect(languageProblems('source/copy.ts', 'const posição = 1;\n')).toEqual([]);
  const stringsAndComments = [
    "const label = 'colour botão';",
    'const pattern = /colour/u;',
    `const template = \`${interpolation} text\`;`,
    ["test('keeps the behav", "iour', () => {});"].join(''),
    'const ratio = total / count / 2;',
    '',
  ].join('\n');
  expect(languageProblems('source/label.ts', stringsAndComments)).toEqual([
    'source/label.ts uses the British spelling behaviour',
  ]);
  const markdown = '# Notes\n\nUse `colour` in code. The grey box.\n\n```\nbotão\n```\n';
  expect(languageProblems('docs/notes.md', markdown)).toEqual([
    'docs/notes.md uses the British spelling grey',
  ]);
  expect(languageProblems('data.json', portuguese)).toEqual([]);
});
