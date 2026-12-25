import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { callsOf, fakeProgramPaths, useFakePrograms } from '#tests/fake-programs';
import { commitAll, git, gitAuthor, startRepositoryWithOrigin } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';
import { runToolkit } from '#tests/toolkit-command';

const FIRST_COMMIT = '1f0c5a7e9b3d2468ace013579bdf02468ace1357';
const LOCK_FILE_COMMAND = 'cp package.json pnpm-lock.yaml';
const OTHER_COMMIT = '2e1d6b8fac4e3579bdf124680ace13579bdf2468';
const PULL_REQUEST_LIST_NAME = 'pull-requests.txt';
const TITLE_FIELD_PATTERN = /--raw-field=title=/gu;
const UPDATE_BRANCH = 'toolkit-update';

function manifest(commit: string): string {
  return `{ "devDependencies": { "toolkit": "github:rafaelss95/toolkit#${commit}" } }\n`;
}

function newVersion(toolkitRoot: string): string {
  git(toolkitRoot, ['commit', '--allow-empty', '--message', 'feat: a new check', '--quiet']);
  return git(toolkitRoot, ['rev-parse', 'HEAD']).trim();
}

function openUpdate(): OpenUpdate {
  const root = project();
  const toolkitRoot = toolkit();
  newVersion(toolkitRoot);
  update(toolkitRoot, root);
  showPullRequests(root, [`12 ${UPDATE_BRANCH}`]);
  return { root, toolkitRoot };
}

function project(): string {
  const root = writeTree({
    '.gitignore': `${[...fakeProgramPaths, PULL_REQUEST_LIST_NAME].join('\n')}\n`,
    'package.json': manifest(FIRST_COMMIT),
    'pnpm-lock.yaml': `${FIRST_COMMIT}\n`,
  });
  startRepositoryWithOrigin(root, writeTree({}));
  git(root, ['push', '--quiet', 'origin', 'main']);
  useFakePrograms(root, {
    gh: [
      'case "$2" in',
      `  *state=open) cat ${PULL_REQUEST_LIST_NAME} ;;`,
      '  */compare/*) echo "feat: a new check (#8)" ;;',
      'esac',
    ],
    pnpm: [LOCK_FILE_COMMAND],
  });
  showPullRequests(root, []);
  return root;
}

function pushedText(root: string, path: string): string {
  return git(root, ['show', `origin/${UPDATE_BRANCH}:${path}`]);
}

function pushFrom(root: string, branch: string, files: Readonly<Record<string, string>>): void {
  git(root, ['switch', '--quiet', branch]);
  for (const [path, text] of Object.entries(files)) {
    writeFileSync(join(root, path), text);
  }
  commitAll(root, 'fix: a change by hand');
  git(root, ['push', '--quiet', 'origin', branch]);
}

function showPullRequests(root: string, lines: ReadonlyArray<string>): void {
  writeFileSync(join(root, PULL_REQUEST_LIST_NAME), lines.map((line) => `${line}\n`).join(''));
}

function subjectsOnBranch(root: string): ReadonlyArray<string> {
  return git(root, ['log', '--format=%s', `origin/main..origin/${UPDATE_BRANCH}`])
    .trim()
    .split('\n');
}

function update(toolkitRoot: string, root: string): string {
  const { status, stdout } = runToolkit(toolkitRoot, ['update-project'], {
    ...gitAuthor,
    GIT_AUTHOR_NAME: 'toolkit',
    PROJECT_FOLDER: root,
  });
  return `${String(status)} ${stdout.trim().split('\n').at(-1) ?? ''}`;
}

function toolkit(): string {
  const root = writeTree({});
  git(root, ['init', '--initial-branch=main', '--quiet']);
  return root;
}

test('a new version opens a pull request with the lock file up to date', () => {
  const root = project();
  const toolkitRoot = toolkit();
  const commit = newVersion(toolkitRoot);
  expect(update(toolkitRoot, root)).toMatch(/^0 /u);
  expect(pushedText(root, 'package.json')).toBe(manifest(commit));
  expect(pushedText(root, 'pnpm-lock.yaml')).toBe(manifest(commit));
  expect(callsOf(root)).toContain(
    'gh api repos/{owner}/{repo}/pulls --raw-field=base=main --raw-field=head=toolkit-update --raw-field=title=build: update the toolkit',
  );
  expect(callsOf(root)).toContain('- feat: a new check (rafaelss95/toolkit#8)');
});

test('the next version goes into the open pull request, on top of the current main', () => {
  const { root, toolkitRoot } = openUpdate();
  pushFrom(root, 'main', { 'notes.txt': 'main\n', 'pnpm-lock.yaml': 'another package\n' });
  const commit = newVersion(toolkitRoot);
  expect(update(toolkitRoot, root)).toMatch(/^0 /u);
  expect(pushedText(root, 'package.json')).toBe(manifest(commit));
  expect(pushedText(root, 'notes.txt')).toBe('main\n');
  expect(subjectsOnBranch(root)).toStrictEqual(['build: update the toolkit']);
  expect(callsOf(root)).toContain('gh api repos/{owner}/{repo}/pulls/12 --method=PATCH');
  expect(callsOf(root).match(TITLE_FIELD_PATTERN)).toHaveLength(1);
});

test('a fix that someone commits to the pull request stays', () => {
  const { root, toolkitRoot } = openUpdate();
  pushFrom(root, UPDATE_BRANCH, { 'notes.txt': 'fixed\n' });
  const commit = newVersion(toolkitRoot);
  expect(update(toolkitRoot, root)).toMatch(/^0 /u);
  expect(pushedText(root, 'package.json')).toBe(manifest(commit));
  expect(pushedText(root, 'notes.txt')).toBe('fixed\n');
  expect(subjectsOnBranch(root)).toStrictEqual([
    'build: update the toolkit',
    'fix: a change by hand',
    'build: update the toolkit',
  ]);
});

test('a merge of main by hand is not a fix, so the branch starts again from main', () => {
  const { root, toolkitRoot } = openUpdate();
  pushFrom(root, 'main', { 'notes.txt': 'main\n' });
  git(root, ['switch', '--quiet', UPDATE_BRANCH]);
  git(root, ['merge', '--quiet', 'main']);
  git(root, ['push', '--quiet', 'origin', UPDATE_BRANCH]);
  newVersion(toolkitRoot);
  expect(update(toolkitRoot, root)).toMatch(/^0 /u);
  expect(subjectsOnBranch(root)).toStrictEqual(['build: update the toolkit']);
});

test('a fix that arrives while the update runs stays', () => {
  const { root, toolkitRoot } = openUpdate();
  const otherRoot = writeTree({});
  const address = git(root, ['remote', 'get-url', 'origin']).trim();
  git(otherRoot, ['clone', '--branch', UPDATE_BRANCH, '--quiet', address, '.']);
  writeFileSync(join(otherRoot, 'notes.txt'), 'fixed\n');
  commitAll(otherRoot, 'fix: a change by hand');
  useFakePrograms(root, {
    pnpm: [LOCK_FILE_COMMAND, `git -C ${otherRoot} push --quiet origin ${UPDATE_BRANCH}`],
  });
  const commit = newVersion(toolkitRoot);
  expect(update(toolkitRoot, root)).toMatch(/^0 /u);
  expect(pushedText(root, 'package.json')).toBe(manifest(commit));
  expect(pushedText(root, 'notes.txt')).toBe('fixed\n');
});

test('a project that takes no push fails without a pull request', () => {
  const root = project();
  git(root, ['remote', 'set-url', '--push', 'origin', join(root, 'missing')]);
  const toolkitRoot = toolkit();
  newVersion(toolkitRoot);
  expect(update(toolkitRoot, root)).toBe(
    '1 toolkit-update took no push in 3 tries, check that the token writes to the project',
  );
  expect(callsOf(root)).not.toContain('--raw-field=title=');
});

test('a branch left by a closed pull request starts again from main', () => {
  const root = project();
  const toolkitRoot = toolkit();
  newVersion(toolkitRoot);
  update(toolkitRoot, root);
  pushFrom(root, UPDATE_BRANCH, { 'notes.txt': 'refused\n' });
  newVersion(toolkitRoot);
  expect(update(toolkitRoot, root)).toMatch(/^0 /u);
  expect(subjectsOnBranch(root)).toStrictEqual(['build: update the toolkit']);
});

test('the update waits for a pull request that already changes the toolkit', () => {
  const root = project();
  const toolkitRoot = toolkit();
  newVersion(toolkitRoot);
  for (const [branch, files] of Object.entries({
    'feat/astro': { 'package.json': manifest(OTHER_COMMIT) },
    'feat/pears': { 'notes.txt': 'pears\n' },
  })) {
    git(root, ['switch', '--create', branch, '--quiet', 'main']);
    pushFrom(root, branch, files);
  }
  showPullRequests(root, ['3 feat/pears', '2 feat/astro']);
  expect(update(toolkitRoot, root)).toBe(
    '0 #2 already changes the toolkit, so the update waits for it',
  );
  expect(git(root, ['branch', '--list', '--remotes', `origin/${UPDATE_BRANCH}`])).toBe('');
});

test('a project on the last version has nothing to update, and one without the toolkit fails', () => {
  const root = project();
  const toolkitRoot = toolkit();
  pushFrom(root, 'main', { 'package.json': manifest(newVersion(toolkitRoot)) });
  expect(update(toolkitRoot, root)).toBe('0 the project already has this version of the toolkit');
  pushFrom(root, 'main', { 'package.json': '{}\n' });
  expect(update(toolkitRoot, root)).toBe('1 package.json does not pin the toolkit to a commit');
  expect(callsOf(root)).toBe('');
});

type OpenUpdate = { root: string; toolkitRoot: string };
