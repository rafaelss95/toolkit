import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, expect, test, vi } from 'vitest';
import {
  bringMainIn,
  commitChanges,
  hasWorkToPush,
  lastAuthor,
  screenshotChangesOf,
} from '#source/branch-update';
import { CommitSubjectError } from '#source/errors/commit-subject-error';
import { MainConflictError } from '#source/errors/main-conflict-error';
import { ScreenshotStatus } from '#source/screenshot-report';
import { writeTree } from '#tests/temporary-files';

const AUTHOR_NAME = 'Someone';
const BRANCH_REF = 'origin/fix/notice';
const HERO_PATH = 'tests/screenshots/phone/light-home-hero.png';
const OFFER_PATH = 'tests/screenshots/phone/light-home-offer.png';

beforeEach(() => {
  for (const role of ['AUTHOR', 'COMMITTER']) {
    vi.stubEnv(`GIT_${role}_EMAIL`, 'someone@example.com');
    vi.stubEnv(`GIT_${role}_NAME`, AUTHOR_NAME);
  }
});

function change(root: string, files: Readonly<Record<string, string | null>>): void {
  for (const [path, text] of Object.entries(files)) {
    if (text == null) {
      rmSync(join(root, path));
      continue;
    }
    writeFileSync(join(root, path), text);
  }
  git(root, ['add', '--all']);
  git(root, ['commit', '--message', 'change']);
}

function git(root: string, parameters: ReadonlyArray<string>): void {
  execFileSync('git', [...parameters], { cwd: root, stdio: 'ignore' });
}

function repository(
  mainFiles: Readonly<Record<string, string | null>>,
  branchFiles: Readonly<Record<string, string | null>>,
): string {
  const root = writeTree({
    '.gitattributes': 'tests/screenshots/** -merge linguist-generated\n',
    [HERO_PATH]: 'hero',
    [OFFER_PATH]: 'offer',
    'notes.txt': 'notes\n',
  });
  git(root, ['init', '--initial-branch', 'main']);
  git(root, ['add', '--all']);
  git(root, ['commit', '--message', 'start']);
  git(root, ['switch', '--create', 'fix/notice']);
  change(root, branchFiles);
  git(root, ['update-ref', `refs/remotes/${BRANCH_REF}`, 'HEAD']);
  git(root, ['switch', 'main']);
  change(root, mainFiles);
  git(root, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  git(root, ['switch', 'fix/notice']);
  return root;
}

test('a merge without a conflict and without a new commit is not pushed', () => {
  const root = repository({ 'notes.txt': 'main\n' }, { [HERO_PATH]: 'branch' });
  bringMainIn(root);
  expect(readFileSync(join(root, 'notes.txt'), 'utf8')).toBe('main\n');
  expect(hasWorkToPush(root, BRANCH_REF)).toBe(false);
});

test('a conflict between generated files takes the one of main, to make it again', () => {
  const root = repository(
    { [HERO_PATH]: 'main', [OFFER_PATH]: null },
    { [HERO_PATH]: 'branch', [OFFER_PATH]: 'branch' },
  );
  bringMainIn(root);
  expect(readFileSync(join(root, HERO_PATH), 'utf8')).toBe('main');
  expect(existsSync(join(root, OFFER_PATH))).toBe(false);
  expect(hasWorkToPush(root, BRANCH_REF)).toBe(true);
});

test('a conflict in a file written by hand stops the update', () => {
  const root = repository({ 'notes.txt': 'main\n' }, { 'notes.txt': 'branch\n' });
  expect(() => {
    bringMainIn(root);
  }).toThrow(MainConflictError);
});

test('only a real change is committed and pushed', () => {
  const root = repository({ 'notes.txt': 'main\n' }, { [HERO_PATH]: 'branch' });
  bringMainIn(root);
  expect(commitChanges(root, '.', 'test: update')).toEqual([]);
  writeFileSync(join(root, HERO_PATH), 'made again');
  expect(commitChanges(root, '.', 'test: update')).toEqual([HERO_PATH]);
  expect(hasWorkToPush(root, BRANCH_REF)).toBe(true);
  expect(lastAuthor(root, 'HEAD')).toBe(AUTHOR_NAME);
});

test('a commit of the update follows the types of the project', () => {
  const root = repository({ 'notes.txt': 'main\n' }, { [HERO_PATH]: 'branch' });
  writeFileSync(join(root, HERO_PATH), 'made again');
  expect(() => commitChanges(root, '.', 'chore: update')).toThrow(CommitSubjectError);
});

test('the report leaves out the encrypted screenshots', () => {
  const secretPath = 'tests/screenshots/phone/secret-light-drawing.png';
  const root = repository(
    { 'notes.txt': 'main\n' },
    {
      '.gitattributes': 'tests/screenshots/*/secret-*.png filter=git-crypt\n',
      [HERO_PATH]: 'branch',
      [secretPath]: 'drawing',
    },
  );
  expect(screenshotChangesOf(root, BRANCH_REF).changes).toEqual([
    { path: HERO_PATH, status: ScreenshotStatus.CHANGED },
  ]);
});

test('the report lists only what the branch changed, and how', () => {
  const addedPath = 'tests/screenshots/phone/light-home-new.png';
  const root = repository(
    { 'notes.txt': 'main\n' },
    { [HERO_PATH]: 'branch', [OFFER_PATH]: null, [addedPath]: 'new' },
  );
  expect(screenshotChangesOf(root, BRANCH_REF).changes).toEqual([
    { path: HERO_PATH, status: ScreenshotStatus.CHANGED },
    { path: addedPath, status: ScreenshotStatus.ADDED },
    { path: OFFER_PATH, status: ScreenshotStatus.REMOVED },
  ]);
});
