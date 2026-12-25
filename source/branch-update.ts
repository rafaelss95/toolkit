import type { ScreenshotChange } from '#source/screenshot-report';
import { MainConflictError } from '#source/errors/main-conflict-error';
import { SCREENSHOT_FOLDER, ScreenshotStatus } from '#source/screenshot-report';
import { commandLines, commandText, isCommandSuccessful, runCommand } from '#source/shell';

export const BOT_NAME = 'github-actions[bot]';
const MAIN_MERGE_MESSAGE = 'build: merge main';
export const MAIN_REF = 'origin/main';
const screenshotStatuses = new Map<string, ScreenshotStatus>([
  ['A', ScreenshotStatus.ADDED],
  ['D', ScreenshotStatus.REMOVED],
  ['M', ScreenshotStatus.CHANGED],
]);

export function bringMainIn(root: string): void {
  if (isCommandSuccessful(root, 'git', ['merge', '--message', MAIN_MERGE_MESSAGE, MAIN_REF])) {
    return;
  }
  const conflictPaths = commandLines(root, 'git', ['diff', '--name-only', '--diff-filter=U']);
  const manualPaths = conflictPaths.filter(
    (path) => !hasAttribute(root, path, 'linguist-generated', 'set'),
  );
  if (manualPaths.length > 0 || conflictPaths.length === 0) {
    throw new MainConflictError(manualPaths);
  }
  for (const path of conflictPaths) {
    if (isCommandSuccessful(root, 'git', ['cat-file', '-e', `${MAIN_REF}:${path}`])) {
      runCommand(root, 'git', ['checkout', MAIN_REF, '--', path]);
      continue;
    }
    runCommand(root, 'git', ['rm', '--force', '--', path]);
  }
  runCommand(root, 'git', ['commit', '--message', MAIN_MERGE_MESSAGE]);
}

export function commitChanges(root: string, path: string, message: string): ReadonlyArray<string> {
  runCommand(root, 'git', ['add', '--all', '--', path]);
  const stagedPaths = commandLines(root, 'git', ['diff', '--cached', '--name-only']);
  if (stagedPaths.length > 0) {
    runCommand(root, 'git', ['commit', '--message', message]);
  }
  return stagedPaths;
}

export function hasWorkToPush(root: string, branchRef: string): boolean {
  const newCommits = commandLines(root, 'git', [
    'rev-list',
    '--no-merges',
    `${branchRef}..HEAD`,
    `^${MAIN_REF}`,
  ]);
  const mergesAlone = isCommandSuccessful(root, 'git', [
    'merge-tree',
    '--write-tree',
    MAIN_REF,
    branchRef,
  ]);
  return newCommits.length > 0 || !mergesAlone;
}

export function lastAuthor(root: string, ref: string): string {
  return commandText(root, 'git', ['log', '-1', '--format=%an', ref]);
}

export function screenshotChangesOf(root: string, ref: string): ScreenshotChanges {
  const beforeRef = commandText(root, 'git', ['merge-base', MAIN_REF, ref]);
  const changes: ScreenshotChange[] = [];
  const lines = commandLines(root, 'git', [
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
    if (hasAttribute(root, path, 'filter', 'git-crypt')) {
      continue;
    }
    changes.push({ path, status: screenshotStatuses.get(letter) ?? ScreenshotStatus.CHANGED });
  }
  return { beforeRef, changes };
}

function hasAttribute(root: string, path: string, name: string, value: string): boolean {
  return commandText(root, 'git', ['check-attr', name, '--', path]).endsWith(`: ${value}`);
}

export type ScreenshotChanges = { beforeRef: string; changes: ReadonlyArray<ScreenshotChange> };
