import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { keyFile, SECRET_TEXT, secretTree } from '#tests/secret-tree';
import { runToolkit } from '#tests/toolkit-command';

function open(root: string, environment: Readonly<Record<string, string>>): number | null {
  return runToolkit(root, ['open'], { GITHUB_ACTIONS: '', GIT_CRYPT_KEY: '', ...environment })
    .status;
}

test('the build opens the secret files with the key', () => {
  const root = secretTree();
  expect(open(root, { GIT_CRYPT_KEY: keyFile.toString('base64') })).toBe(0);
  expect(readFileSync(join(root, 'secret', 'grapes.txt'), 'utf8')).toBe(SECRET_TEXT);
  expect(open(root, {})).toBe(0);
});

test('the build stops without the key, and in GitHub Actions', () => {
  const root = secretTree();
  expect(open(root, {})).toBe(1);
  expect(open(root, { GITHUB_ACTIONS: 'true', GIT_CRYPT_KEY: keyFile.toString('base64') })).toBe(1);
});
