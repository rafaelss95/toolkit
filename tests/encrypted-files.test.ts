import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { lockedPaths, openFiles, plainCommittedPaths } from '#source/encrypted-files';
import { gitCryptKey } from '#source/git-crypt';
import { keyFile, SECRET_TEXT, secretTree } from '#tests/secret-tree';

test('finds a secret file committed without encryption', () => {
  expect(plainCommittedPaths(secretTree())).toEqual(['secret/pears.txt']);
});

test('opens the encrypted files of a checkout with the key', () => {
  const root = secretTree();
  expect(lockedPaths(root)).toEqual(['secret/grapes.txt']);
  expect(openFiles(root, gitCryptKey(keyFile))).toEqual(['secret/grapes.txt']);
  expect(readFileSync(join(root, 'secret', 'grapes.txt'), 'utf8')).toBe(SECRET_TEXT);
  expect(lockedPaths(root)).toEqual([]);
});

test('skips a secret file that the checkout left out', () => {
  const root = secretTree();
  rmSync(join(root, 'secret', 'grapes.txt'));
  expect(lockedPaths(root)).toEqual([]);
});
