import { join } from 'node:path';
import { expect, test } from 'vitest';
import { checkSorted } from '#source/checks/sorted';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const gitignore = '*.log\n.env\n';
const readme = '<!-- sort:names -->\n\n- alpha\n- beta\n\n<!-- /sort:names -->\n';

test('the repository is sorted', () => {
  expect(checkSorted(repositoryRoot())).toEqual([]);
});

test('json keys are sorted at every level', () => {
  const root = writeTree({
    '.gitignore': gitignore,
    'README.md': readme,
    'broken.json': '{',
    'data.json': '{ "alpha": [1, null, { "beta": 2 }], "gamma": false }\n',
    'package-lock.json': '{ "zeta": 1, "alpha": 2 }\n',
    'wrong.json': '{ "alpha": [{ "zeta": 1, "beta": 2 }] }\n',
  });
  expect(checkSorted(root)).toEqual([
    `${join(root, 'broken.json')} is not valid JSON`,
    `${join(root, 'wrong.json')} $.alpha[0] keys are not sorted`,
  ]);
});

test('gitignore entries and marked markdown lists are sorted', () => {
  const root = writeTree({
    '.gitignore': '# generated\n.env\n*.log\n',
    'README.md':
      '<!-- sort:names -->\n- beta\n- alpha\n<!-- /sort:names -->\n<!-- sort:open -->\n- alpha\n',
    'docs/table.md': [
      '<!-- sort:rules -->',
      '| Rule | Reason |',
      '| --- | --- |',
      '| `zulu` | later |',
      '| `alpha` | earlier |',
      '<!-- /sort:rules -->',
      '',
    ].join('\n'),
  });
  expect(checkSorted(root)).toEqual([
    '.gitignore entries are not sorted',
    'README.md names is not sorted: beta, alpha',
    'README.md is missing the open sort end marker',
    'docs/table.md rules is not sorted: `zulu`, `alpha`',
  ]);
});

test('a missing gitignore or readme is reported', () => {
  const root = writeTree({ 'a.txt': 'a' });
  expect(checkSorted(root)).toEqual([
    `${join(root, '.gitignore')} is missing`,
    `${join(root, 'README.md')} is missing`,
  ]);
});

test('constant string lists in source folders are sorted', () => {
  const root = writeTree({
    '.gitignore': gitignore,
    'README.md': readme,
    'source/lists.ts': [
      'const prefixes = ["is", "can", "has"] as const;',
      'const tags = new Set<string>(["zulu", "alpha"]);',
      'const command = ["git", "log", "--format"];',
      'const properties = ["--b", "--a"];',
      'const mixed = ["b", 1];',
      'const single = ["b"];',
      'let changing = ["b", "a"];',
      'const empty = new Set();',
      '',
    ].join('\n'),
    'tests/lists.ts': 'const tags = ["zulu", "alpha"];\n',
  });
  expect(checkSorted(root)).toEqual([
    `${join(root, 'source/lists.ts')} prefixes entries are not sorted: is, can, has`,
    `${join(root, 'source/lists.ts')} tags entries are not sorted: zulu, alpha`,
  ]);
});

test('enum members, type fields, and type aliases are sorted', () => {
  const root = writeTree({
    '.gitignore': gitignore,
    'README.md': readme,
    'members.ts': [
      "const zebra = 'zebra';",
      'enum Letters {',
      "  ZEBRA = 'zebra',",
      "  ALPHA = 'alpha',",
      '}',
      'enum Computed {',
      "  [zebra] = 'zebra',",
      '}',
      'type Zeta = { zeta: string; alpha: string };',
      "type Alpha = { alpha: string; 'beta': string; 1: string };",
      'type Callback = { (value: string): void };',
      'function run() {}',
      '',
    ].join('\n'),
    'view.js': "export const label = 'view';\n",
  });
  const path = join(root, 'members.ts');
  expect(checkSorted(root)).toEqual([
    `${path} must declare type aliases at the end of the file`,
    `${path} type aliases are not sorted: Zeta, Alpha, Callback`,
    `${path} Letters members are not sorted: ZEBRA, ALPHA`,
    `${path} Zeta fields are not sorted: zeta, alpha`,
    `${path} Alpha fields are not sorted: alpha, beta, 1`,
  ]);
});

test('class names and the check script steps are sorted', () => {
  const root = writeTree({
    '.gitignore': gitignore,
    'README.md': readme,
    'package.json': '{ "scripts": { "check": "toolkit check && astro check" } }\n',
    'src/Card.astro': '<div class="card card-wide">\n  <p class="text strong"></p>\n</div>\n',
    'src/card.tsx': "export const card = <div className='wide card' class:list={['b', 'a']} />;\n",
  });
  expect(checkSorted(root)).toEqual([
    'package.json check runs toolkit check, astro check out of order',
    'src/Card.astro:2 class names are not sorted: text strong',
    'src/card.tsx:1 class names are not sorted: wide card',
  ]);
});
