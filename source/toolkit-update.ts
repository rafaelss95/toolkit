import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BOT_NAME, MAIN_REF } from '#source/branch-update';
import { commandLines, commandText } from '#source/shell';

const PACKAGE_FILE_NAME = 'package.json';
const PINNED_COMMIT_PATTERN = /(?<=github:rafaelss95\/toolkit#)[\da-f]{40}/u;
const PULL_REQUEST_REFERENCE_PATTERN = /#(?=\d+\)$)/u;
const SHORT_COMMIT_LENGTH = 7;
export const TOOLKIT_REPOSITORY = 'rafaelss95/toolkit';
const TOOLKIT_ADDRESS = `https://github.com/${TOOLKIT_REPOSITORY}`;
export const UPDATE_BRANCH = 'toolkit-update';
export const UPDATE_REF = `origin/${UPDATE_BRANCH}`;

export function branchToStartFrom(root: string, authorName: string): string {
  const names = commandLines(root, 'git', [
    'log',
    '--format=%an',
    '--no-merges',
    `${MAIN_REF}..${UPDATE_REF}`,
  ]);
  const hasWorkOfOthers = names.some((name) => name !== authorName && name !== BOT_NAME);
  return hasWorkOfOthers ? UPDATE_REF : MAIN_REF;
}

export function isChangingToolkit(root: string, branch: string): boolean {
  const changedFiles = commandLines(root, 'git', [
    'diff',
    `-G${TOOLKIT_REPOSITORY}#`,
    '--name-only',
    `${MAIN_REF}...origin/${branch}`,
    '--',
    PACKAGE_FILE_NAME,
  ]);
  return changedFiles.length > 0;
}

export function pinCommit(root: string, commit: string): void {
  const path = join(root, PACKAGE_FILE_NAME);
  writeFileSync(path, readFileSync(path, 'utf8').replace(PINNED_COMMIT_PATTERN, commit));
}

export function pinnedCommit(root: string): string | null {
  const text = commandText(root, 'git', ['show', `${MAIN_REF}:${PACKAGE_FILE_NAME}`]);
  const [commit = null] = PINNED_COMMIT_PATTERN.exec(text) ?? [];
  return commit;
}

export function updateDescription({ commit, previousCommit, subjects }: ToolkitChange): string {
  const comparison = `${TOOLKIT_ADDRESS}/compare/${previousCommit}...${commit}`;
  return [
    '## What changed',
    '',
    `Moves the toolkit from \`${shortCommit(previousCommit)}\` to \`${shortCommit(commit)}\`, with [these changes](${comparison}):`,
    '',
    ...subjects.map(
      (subject) => `- ${subject.replace(PULL_REQUEST_REFERENCE_PATTERN, `${TOOLKIT_REPOSITORY}#`)}`,
    ),
    '',
    'While this pull request is open, the next change of the toolkit goes into it too. A fix that someone commits here stays.',
    '',
    '## Screenshots or videos',
    '',
    'No visible change.',
    '',
  ].join('\n');
}

function shortCommit(commit: string): string {
  return commit.slice(0, SHORT_COMMIT_LENGTH);
}

type ToolkitChange = { commit: string; previousCommit: string; subjects: ReadonlyArray<string> };
