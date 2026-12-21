import type { ScreenshotChange } from '#source/screenshot-report';
import { isConventionalCommitSubject } from '#source/checks/commit-type';
import { CommitSubjectError } from '#source/errors/commit-subject-error';
import { MainConflictError } from '#source/errors/main-conflict-error';
import { ScreenshotStatus } from '#source/screenshot-report';
import { commandLines, commandText, isCommandSuccessful, runCommand } from '#source/shell';

export const BOT_NAME = 'github-actions[bot]';
const MAIN_MERGE_MESSAGE = 'build: merge main';
const MAIN_REF = 'origin/main';
const SCREENSHOT_FOLDER = 'tests/screenshots';
const screenshotStatuses = new Map<string, ScreenshotStatus>([
  ['A', ScreenshotStatus.ADDED],
  ['D', ScreenshotStatus.REMOVED],
  ['M', ScreenshotStatus.CHANGED],
]);

export function bringMainIn(root: string): void {
  if (isGitSuccessful(root, ['merge', '--message', MAIN_MERGE_MESSAGE, MAIN_REF])) {
    return;
  }
  const conflictPaths = gitLines(root, ['diff', '--name-only', '--diff-filter=U']);
  const manualPaths = conflictPaths.filter((path) => !isGeneratedPath(root, path));
  if (manualPaths.length > 0 || conflictPaths.length === 0) {
    throw new MainConflictError(manualPaths);
  }
  for (const path of conflictPaths) {
    if (isGitSuccessful(root, ['cat-file', '-e', `${MAIN_REF}:${path}`])) {
      git(root, ['checkout', MAIN_REF, '--', path]);
      continue;
    }
    git(root, ['rm', '--force', '--', path]);
  }
  commit(root, MAIN_MERGE_MESSAGE);
}

export function commitChanges(root: string, path: string, message: string): ReadonlyArray<string> {
  git(root, ['add', '--all', '--', path]);
  const stagedPaths = gitLines(root, ['diff', '--cached', '--name-only']);
  if (stagedPaths.length > 0) {
    commit(root, message);
  }
  return stagedPaths;
}

export function hasWorkToPush(root: string, branchRef: string): boolean {
  const newCommits = gitLines(root, [
    'rev-list',
    '--no-merges',
    `${branchRef}..HEAD`,
    `^${MAIN_REF}`,
  ]);
  const mergesAlone = isGitSuccessful(root, ['merge-tree', '--write-tree', MAIN_REF, branchRef]);
  return newCommits.length > 0 || !mergesAlone;
}

export function lastAuthor(root: string, ref: string): string {
  return commandText({ parameters: ['log', '-1', '--format=%an', ref], program: 'git', root });
}

export function screenshotChangesOf(root: string, ref: string): ScreenshotChanges {
  const beforeRef = commandText({
    parameters: ['merge-base', MAIN_REF, ref],
    program: 'git',
    root,
  });
  const changes: ScreenshotChange[] = [];
  const lines = gitLines(root, [
    'diff',
    '--name-status',
    '--no-renames',
    beforeRef,
    ref,
    '--',
    SCREENSHOT_FOLDER,
  ]);
  for (const line of lines) {
    const [letter = '', path = ''] = line.split('\t');
    if (isEncryptedPath(root, path)) {
      continue;
    }
    changes.push({ path, status: screenshotStatuses.get(letter) ?? ScreenshotStatus.CHANGED });
  }
  return { beforeRef, changes };
}

function commit(root: string, message: string): void {
  if (!isConventionalCommitSubject(message)) {
    throw new CommitSubjectError(message);
  }
  git(root, ['commit', '--message', message]);
}

function git(root: string, parameters: ReadonlyArray<string>): void {
  runCommand({ parameters, program: 'git', root });
}

function gitLines(root: string, parameters: ReadonlyArray<string>): ReadonlyArray<string> {
  return commandLines({ parameters, program: 'git', root });
}

function isEncryptedPath(root: string, path: string): boolean {
  const [line = ''] = gitLines(root, ['check-attr', 'filter', '--', path]);
  return line.endsWith(': git-crypt');
}

function isGeneratedPath(root: string, path: string): boolean {
  const [line = ''] = gitLines(root, ['check-attr', 'linguist-generated', '--', path]);
  return line.endsWith(': set');
}

function isGitSuccessful(root: string, parameters: ReadonlyArray<string>): boolean {
  return isCommandSuccessful({ parameters, program: 'git', root });
}

export type ScreenshotChanges = { beforeRef: string; changes: ReadonlyArray<ScreenshotChange> };
