import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import {
  encryptedPathsIn,
  lockedPaths,
  openFiles,
  plainCommittedPaths,
} from '#source/encrypted-files';
import { gitCryptKey } from '#source/git-crypt';
import { keyFile, SECRET_TEXT, secretTree } from '#tests/secret-tree';
import { writeTree } from '#tests/temporary-files';

test('finds a secret file committed without encryption', () => {
  expect(plainCommittedPaths(secretTree())).toStrictEqual(['secret/pears.txt']);
});

test('opens the encrypted files of a checkout with the key', () => {
  const root = secretTree();
  expect(lockedPaths(root)).toStrictEqual(['secret/grapes.txt']);
  expect(openFiles(root, gitCryptKey(keyFile))).toStrictEqual(['secret/grapes.txt']);
  expect(readFileSync(join(root, 'secret', 'grapes.txt'), 'utf8')).toBe(SECRET_TEXT);
  expect(lockedPaths(root)).toStrictEqual([]);
});

test('skips a secret file that the checkout left out', () => {
  const root = secretTree();
  rmSync(join(root, 'secret', 'grapes.txt'));
  expect(lockedPaths(root)).toStrictEqual([]);
});

test('names the encrypted files of a list, also one that Git does not have yet', () => {
  const paths = ['notes.txt', 'secret/new.txt', 'secret/pears.txt'];
  expect([...encryptedPathsIn(secretTree(), paths)]).toStrictEqual([
    'secret/new.txt',
    'secret/pears.txt',
  ]);
  expect([...encryptedPathsIn(writeTree({}), paths)]).toStrictEqual([]);
});
