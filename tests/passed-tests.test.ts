import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { contentIdentity, passedTestFiles, savePassedTestFiles } from '#source/passed-tests';
import { startRepository } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';

const GRAPE_TEST_PATH = 'tests/browser/grape.spec.ts';
const HOME_TEST_PATH = 'tests/browser/home.spec.ts';

test('the identity follows the content of every file, also one Git does not track yet', () => {
  const root = writeTree({ '.gitignore': 'dist\n', 'grape.txt': 'green' });
  startRepository(root);
  const identity = contentIdentity(root);
  writeFileSync(join(root, 'dist'), 'built');
  expect(contentIdentity(root)).toBe(identity);
  writeFileSync(join(root, 'maçã.txt'), 'red');
  const newIdentity = contentIdentity(root);
  expect(newIdentity).not.toBe(identity);
  writeFileSync(join(root, 'maçã.txt'), 'green');
  expect(contentIdentity(root)).not.toBe(newIdentity);
});

test('the files that passed add up while the code stays the same', () => {
  const root = writeTree({});
  expect(passedTestFiles(root, 'one').size).toBe(0);
  savePassedTestFiles(root, 'one', [HOME_TEST_PATH]);
  savePassedTestFiles(root, 'one', [GRAPE_TEST_PATH]);
  expect([...passedTestFiles(root, 'one')]).toStrictEqual([GRAPE_TEST_PATH, HOME_TEST_PATH]);
  savePassedTestFiles(root, 'other', [GRAPE_TEST_PATH]);
  expect(passedTestFiles(root, 'one').size).toBe(0);
  expect([...passedTestFiles(root, 'other')]).toStrictEqual([GRAPE_TEST_PATH]);
});
