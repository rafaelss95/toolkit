import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { callsOf, fakeProgramPaths, useFakePrograms } from '#tests/fake-programs';
import { commitAll, git, gitAuthor, startRepositoryWithOrigin } from '#tests/git-repository';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const branch = 'fix/menu';
const EXECUTABLE_MODE = 0o755;
const picturePath = 'tests/screenshots/phone/light-home-hero.png';
const cliPath = join(repositoryRoot(), 'bin/toolkit.js');
const botAuthor = { ...gitAuthor, GIT_AUTHOR_NAME: 'github-actions[bot]' } as const;
const fakeToolkit = [
  '#!/bin/sh',
  'if [ "$1" = generated ]; then cat art.txt > menu.txt; fi',
  `if [ "$1" = screenshots ]; then cat menu.txt > ${picturePath}; fi`,
  '',
].join('\n');

function run(root: string, command: string): string {
  const { status, stdout } = spawnSync(process.execPath, [cliPath, command], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...botAuthor,
      BRANCH: branch,
      GITHUB_EVENT_NAME: 'pull_request',
      GITHUB_REPOSITORY: 'owner/shop',
    },
  });
  return `${String(status)} ${stdout}`;
}

function conflictingRepository(): string {
  const root = writeTree({
    '.gitattributes':
      'menu.txt -merge linguist-generated\ntests/screenshots/** -merge linguist-generated\n',
    '.gitignore': `${['node_modules', ...fakeProgramPaths].join('\n')}\n`,
    'art.txt': 'grapes',
    'menu.txt': 'grapes',
    'node_modules/.bin/toolkit': fakeToolkit,
    'notes.txt': 'one\n',
    'tests/screenshots/phone/light-home-hero.png': 'grapes',
    'toolkit.config.json': JSON.stringify({
      generatedFiles: [{ files: ['menu.txt'], inputs: ['art.txt'], script: 'menu:build' }],
    }),
  });
  chmodSync(join(root, 'node_modules/.bin/toolkit'), EXECUTABLE_MODE);
  startRepositoryWithOrigin(root, writeTree({}));
  git(root, ['switch', '--create', branch, '--quiet']);
  for (const path of ['art.txt', 'menu.txt', picturePath]) {
    writeFileSync(join(root, path), 'plums');
  }
  commitAll(root, 'feat: plums');
  git(root, ['switch', 'main', '--quiet']);
  writeFileSync(join(root, 'menu.txt'), 'pears');
  writeFileSync(join(root, 'notes.txt'), 'two\n');
  commitAll(root, 'feat: pears');
  git(root, ['push', '--quiet', 'origin', 'main', branch]);
  git(root, ['fetch', '--quiet', 'origin']);
  return root;
}

test('a branch that conflicts only in generated files gets main and new files', () => {
  const root = conflictingRepository();
  useFakePrograms(root, { gh: ['if [ "$2" = list ]; then echo 12; fi'], npm: [] });
  expect(run(root, 'update-branch')).toMatch(/^0 /u);
  expect(readFileSync(join(root, 'menu.txt'), 'utf8')).toBe('plums');
  expect(readFileSync(join(root, 'notes.txt'), 'utf8')).toBe('two\n');
  expect(callsOf(root)).toBe('npm ci\nnpm run build\n');
  expect(run(root, 'push-branch')).toBe('0 #12 has comment\n');
  expect(callsOf(root)).toContain('gh pr comment 12 --body ### Sections that change their look');
  git(root, ['fetch', '--quiet', 'origin']);
  expect(git(root, ['log', '--format=%s', '-2', `origin/${branch}`]).trim()).toBe(
    'build: make the generated files again\nbuild: merge main',
  );
  expect(run(root, 'update-branch')).toBe('0 the last commit is already an update\n');
});

test('a command that updates a branch asks for the branch', () => {
  const root = writeTree({});
  const { status, stdout } = spawnSync(process.execPath, [cliPath, 'update-branch'], {
    cwd: root,
    encoding: 'utf8',
  });
  expect(status).toBe(1);
  expect(stdout).toContain('toolkit update-branch needs BRANCH');
  expect(existsSync(join(root, 'node_modules'))).toBe(false);
});
