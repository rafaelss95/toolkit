import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { installHooks } from '#source/git-hooks';
import { writeTree } from '#tests/temporary-files';

const OWNER_EXECUTE_BIT = 0o100;

test('the hooks clean the message and check the project before a commit', () => {
  const root = repositoryWith({});
  expect(installHooks(root)).toEqual([]);
  expect(hookText(root, 'commit-msg')).toBe(
    '#!/bin/sh\nexec node_modules/.bin/toolkit commit-message "$1"\n',
  );
  expect(hookText(root, 'pre-commit')).toBe('#!/bin/sh\nexec node_modules/.bin/toolkit check\n');
  const { mode } = statSync(join(root, '.git/hooks/pre-commit'));
  expect(mode & OWNER_EXECUTE_BIT).toBe(OWNER_EXECUTE_BIT);
  expect(installHooks(root)).toEqual([]);
});

test('a hook the project already has stays, and the line to add is shown', () => {
  const root = repositoryWith({ '.git/hooks/pre-commit': '#!/bin/sh\necho own\n' });
  expect(installHooks(root)).toEqual([
    'pre-commit already has a hook of its own, add the line "node_modules/.bin/toolkit check"',
  ]);
  expect(hookText(root, 'pre-commit')).toBe('#!/bin/sh\necho own\n');
});

test('a folder outside Git gets no hook', () => {
  expect(installHooks(writeTree({ 'README.md': '# Grapes\n' }))).toEqual([]);
});

function hookText(root: string, name: string): string {
  return readFileSync(join(root, '.git/hooks', name), 'utf8');
}

function repositoryWith(files: Readonly<Record<string, string>>): string {
  const root = writeTree({ 'README.md': '# Grapes\n', ...files });
  execFileSync('git', ['init', '--quiet', '--template='], { cwd: root });
  return root;
}
