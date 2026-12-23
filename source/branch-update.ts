import type { ScreenshotChange } from '#source/screenshot-report';
import { isConventionalCommitSubject } from '#source/checks/commit-type';
import { CommitSubjectError } from '#source/errors/commit-subject-error';
import { MainConflictError } from '#source/errors/main-conflict-error';
import { ScreenshotStatus } from '#source/screenshot-report';
import { commandLines, commandText, isCommandSuccessful, runCommand } from '#source/shell';

export const botName = 'github-actions[bot]';
const mainMergeMessage = 'build: merge main';
const mainRef = 'origin/main';
const screenshotFolder = 'tests/screenshots';
const screenshotStatuses = new Map<string, ScreenshotStatus>([
  ['A', ScreenshotStatus.ADDED],
  ['D', ScreenshotStatus.REMOVED],
  ['M', ScreenshotStatus.CHANGED],
]);

export function bringMainIn(root: string): void {
  if (isGitSuccessful(root, ['merge', '--message', mainMergeMessage, mainRef])) {
    return;
  }
  const conflictPaths = gitLines(root, ['diff', '--name-only', '--diff-filter=U']);
  const manualPaths = conflictPaths.filter((path) => !isGeneratedPath(root, path));
  if (manualPaths.length > 0 || conflictPaths.length === 0) {
    throw new MainConflictError(manualPaths);
  }
  for (const path of conflictPaths) {
    if (isGitSuccessful(root, ['cat-file', '-e', `${mainRef}:${path}`])) {
      git(root, ['checkout', mainRef, '--', path]);
      continue;
    }
    git(root, ['rm', '--force', '--', path]);
  }
  commit(root, mainMergeMessage);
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
    `^${mainRef}`,
  ]);
  const mergesAlone = isGitSuccessful(root, ['merge-tree', '--write-tree', mainRef, branchRef]);
  return newCommits.length > 0 || !mergesAlone;
}

export function lastAuthor(root: string, ref: string): string {
  return commandText({ parameters: ['log', '-1', '--format=%an', ref], program: 'git', root });
}

export function screenshotChangesOf(root: string, ref: string): ScreenshotChanges {
  const beforeRef = commandText({ parameters: ['merge-base', mainRef, ref], program: 'git', root });
  const changes: ScreenshotChange[] = [];
  const lines = gitLines(root, [
    'diff',
    '--name-status',
    '--no-renames',
    beforeRef,
    ref,
    '--',
    screenshotFolder,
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
