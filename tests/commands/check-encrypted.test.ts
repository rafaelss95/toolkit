import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');

test('a secret file committed in plain text fails, and a project without secrets passes', () => {
  const root = writeTree({
    '.gitattributes': 'secret/** filter=git-crypt\n',
    'secret/pears.txt': 'pears',
  });
  execFileSync('git', ['init', '--quiet'], { cwd: root });
  execFileSync('git', ['add', '.'], { cwd: root });
  const failing = spawnSync(process.execPath, [CLI_PATH, 'encrypted'], {
    cwd: root,
    encoding: 'utf8',
  });
  expect(failing.status).toBe(1);
  expect(failing.stdout).toContain('secret/pears.txt is committed without encryption');
  const plain = writeTree({ 'shop.txt': 'shop' });
  execFileSync('git', ['init', '--quiet'], { cwd: plain });
  execFileSync('git', ['add', '.'], { cwd: plain });
  expect(spawnSync(process.execPath, [CLI_PATH, 'encrypted'], { cwd: plain }).status).toBe(0);
});
