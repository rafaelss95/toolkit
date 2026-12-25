import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { listFiles } from '#source/checks/files';
import { git } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';

test('files are listed outside generated folders', () => {
  const root = writeTree({
    'a.txt': 'a',
    'b.txt': 'b',
    'coverage/skipped.txt': 'skipped',
    'nested/c.txt': 'c',
    'node_modules/skipped.txt': 'skipped',
  });
  expect(listFiles(root)).toStrictEqual([
    join(root, 'a.txt'),
    join(root, 'b.txt'),
    join(root, 'nested', 'c.txt'),
  ]);
});

test('a link to a folder is not a file of the repository', () => {
  const root = writeTree({ 'a.txt': 'a' });
  const elsewhere = writeTree({ 'b.txt': 'b' });
  git(root, ['init', '--quiet']);
  symlinkSync(elsewhere, join(root, 'linked'));
  expect(listFiles(root)).toStrictEqual([join(root, 'a.txt')]);
});
