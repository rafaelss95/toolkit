import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { encryptedFile, gitCryptKey } from '#source/git-crypt';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');
const keyFile = readFileSync(join(repositoryRoot(), 'tests/fixtures/git-crypt/test.key'));

function lockedTree(): string {
  const root = writeTree({ '.gitattributes': 'secret/** filter=git-crypt\n', 'secret/.keep': '' });
  writeFileSync(
    join(root, 'secret', 'grapes.txt'),
    encryptedFile(Buffer.from('grapes'), gitCryptKey(keyFile)),
  );
  execFileSync('git', ['init', '--quiet'], { cwd: root });
  execFileSync('git', ['add', '.'], { cwd: root });
  return root;
}

function open(root: string, environment: Readonly<Record<string, string>>): number | null {
  return spawnSync(process.execPath, [CLI_PATH, 'open'], {
    cwd: root,
    env: { ...process.env, GITHUB_ACTIONS: '', GIT_CRYPT_KEY: '', ...environment },
  }).status;
}

test('the build opens the secret files with the key', () => {
  const root = lockedTree();
  expect(open(root, { GIT_CRYPT_KEY: keyFile.toString('base64') })).toBe(0);
  expect(readFileSync(join(root, 'secret', 'grapes.txt'), 'utf8')).toBe('grapes');
  expect(open(root, {})).toBe(0);
});

test('the build stops without the key, and in GitHub Actions', () => {
  const root = lockedTree();
  expect(open(root, {})).toBe(1);
  expect(open(root, { GITHUB_ACTIONS: 'true', GIT_CRYPT_KEY: keyFile.toString('base64') })).toBe(1);
});
