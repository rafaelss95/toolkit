import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import {
  baseFingerprint,
  changedGeneratedFiles,
  currentFingerprint,
  fingerprint,
  inputPaths,
  scriptsOfFile,
} from '#source/generated-files';
import { startRepository } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';

const menu = {
  entries: ['scripts/build-menu.ts'],
  files: ['public/menu.pdf'],
  ignoredInputs: ['source/notes/'],
  inputs: ['art/'],
  script: 'menu:build',
} as const;

function repository(): string {
  const root = writeTree({
    'README.md': '# Grapes\n',
    'art/grapes.svg': '<svg />',
    'package.json': JSON.stringify({ imports: { '#source/*': './source/*' } }),
    'public/menu.pdf': 'menu',
    'scripts/build-menu.ts':
      "import { copy } from '#source/copy';\nimport { sizes } from '#source/sizes';\nprint(copy.text.title, sizes);\n",
    'source/copy.ts': "export const copy = { text: { footer: 'Bye', title: 'Menu' } } as const;\n",
    'source/sizes.ts': 'export const sizes = [1, 2];\n',
  });
  startRepository(root);
  return root;
}

function copyWith(footer: string, title: string): Readonly<Record<string, string>> {
  return {
    'source/copy.ts': `export const copy = { text: { footer: '${footer}', title: '${title}' } } as const;\n`,
  };
}

function hasChangedAfter(files: Readonly<Record<string, string>>): boolean {
  const root = repository();
  for (const [path, text] of Object.entries(files)) {
    writeFileSync(join(root, path), text);
  }
  return currentFingerprint(root, menu) !== baseFingerprint(root, menu, 'HEAD');
}

test('an output depends on its inputs, on what its script imports, and on itself', () => {
  expect(hasChangedAfter({})).toBe(false);
  expect(hasChangedAfter({ 'README.md': '# Pears\n' })).toBe(false);
  expect(hasChangedAfter({ 'art/pears.svg': '<svg />' })).toBe(true);
  expect(hasChangedAfter({ 'source/sizes.ts': 'export const sizes = [3];\n' })).toBe(true);
  expect(hasChangedAfter({ 'public/menu.pdf': 'edited by hand' })).toBe(true);
});

test('only the copy that the output shows counts', () => {
  expect(hasChangedAfter(copyWith('See you', 'Menu'))).toBe(false);
  expect(hasChangedAfter(copyWith('Bye', 'Today'))).toBe(true);
});

test('tests and ignored files are not inputs', () => {
  const paths = ['art/grapes.svg', 'art/grapes.test.ts', 'source/notes/plan.ts', 'source/sizes.ts'];
  expect(inputPaths(menu, paths, ['source/notes/plan.ts', 'source/sizes.ts'])).toStrictEqual([
    'art/grapes.svg',
    'source/sizes.ts',
  ]);
});

test('a generated file that changes names the script that makes it', () => {
  const root = repository();
  expect(changedGeneratedFiles(root, [menu])).toStrictEqual([]);
  writeFileSync(join(root, 'public/menu.pdf'), 'new menu');
  expect(changedGeneratedFiles(root, [menu])).toStrictEqual(['public/menu.pdf']);
  expect(changedGeneratedFiles(root, [])).toStrictEqual([]);
  expect(scriptsOfFile('public/menu.pdf', [menu])).toStrictEqual(['menu:build']);
  expect(scriptsOfFile('public/other.pdf', [menu])).toStrictEqual([]);
});

test('the fingerprint does not depend on the order of the files', () => {
  const first = { identity: 'one', path: 'a.ts' };
  const second = { identity: 'two', path: 'b.ts' };
  expect(fingerprint([first, second])).toBe(fingerprint([second, first]));
  expect(fingerprint([first, second])).not.toBe(
    fingerprint([first, { ...second, identity: 'three' }]),
  );
});
