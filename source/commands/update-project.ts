import { commitChanges, MAIN_REF } from '#source/branch-update';
import { reportProblems } from '#source/checks/report';
import { writeLockFile } from '#source/package-scripts';
import { commandLines, commandText, isCommandSuccessful, runCommand } from '#source/shell';
import {
  branchToStartFrom,
  isChangingToolkit,
  pinCommit,
  pinnedCommit,
  TOOLKIT_REPOSITORY,
  UPDATE_BRANCH,
  UPDATE_REF,
  updateDescription,
} from '#source/toolkit-update';

const { GIT_AUTHOR_NAME: authorName = '', PROJECT_FOLDER: projectFolder = '' } = process.env;
const MAXIMUM_ATTEMPT_COUNT = 3;
const PULL_REQUESTS_PATH = 'repos/{owner}/{repo}/pulls';
const TITLE = 'build: update the toolkit';
const TOOLKIT_ROOT = process.cwd();

function openPullRequests(): ReadonlyArray<PullRequestBranch> {
  const lines = commandLines(projectFolder, 'gh', [
    'api',
    `${PULL_REQUESTS_PATH}?base=main&per_page=100&state=open`,
    String.raw`--jq=.[] | select(.head.repo.full_name == .base.repo.full_name) | "\(.number) \(.head.ref)"`,
  ]);
  return lines.map((line) => {
    const [number = '', branch = ''] = line.split(' ');
    return { branch, number };
  });
}

function print(line: string): void {
  process.stdout.write(`${line}\n`);
}

function pushUpdate(commit: string, isOpen: boolean, attemptNumber = 1): void {
  const startRef = isOpen ? branchToStartFrom(projectFolder, authorName) : MAIN_REF;
  const switchParameters = ['--no-track', '--force-create', UPDATE_BRANCH, startRef];
  runCommand(projectFolder, 'git', ['switch', ...switchParameters]);
  pinCommit(projectFolder, commit);
  writeLockFile(projectFolder);
  commitChanges(projectFolder, '.', TITLE);
  if (isCommandSuccessful(projectFolder, 'git', ['diff', '--quiet', UPDATE_REF, 'HEAD'])) {
    return;
  }
  const pushParameters = ['push', '--force-with-lease', 'origin', UPDATE_BRANCH];
  if (attemptNumber === MAXIMUM_ATTEMPT_COUNT) {
    runCommand(projectFolder, 'git', pushParameters);
  } else if (!isCommandSuccessful(projectFolder, 'git', pushParameters)) {
    runCommand(projectFolder, 'git', ['fetch', 'origin']);
    pushUpdate(commit, isOpen, attemptNumber + 1);
  }
}

function showPullRequest(number: string | null, body: string): void {
  const parameters =
    number == null
      ? [
          PULL_REQUESTS_PATH,
          '--raw-field=base=main',
          `--raw-field=head=${UPDATE_BRANCH}`,
          `--raw-field=title=${TITLE}`,
        ]
      : [`${PULL_REQUESTS_PATH}/${number}`, '--method=PATCH'];
  runCommand(projectFolder, 'gh', [
    'api',
    ...parameters,
    `--raw-field=body=${body}`,
    '--jq=.html_url',
  ]);
}

function updateProject(commit: string, previousCommit: string): void {
  const pullRequests = openPullRequests();
  const other = pullRequests.find(
    ({ branch }) => branch !== UPDATE_BRANCH && isChangingToolkit(projectFolder, branch),
  );
  if (other != null) {
    print(`#${other.number} already changes the toolkit, so the update waits for it`);
    return;
  }
  const current = pullRequests.find(({ branch }) => branch === UPDATE_BRANCH);
  pushUpdate(commit, current != null);
  const subjects = commandLines(projectFolder, 'gh', [
    'api',
    `repos/${TOOLKIT_REPOSITORY}/compare/${previousCommit}...${commit}`,
    String.raw`--jq=.commits[].commit.message | split("\n")[0]`,
  ]);
  showPullRequest(current?.number ?? null, updateDescription({ commit, previousCommit, subjects }));
}

if (authorName.length === 0 || projectFolder.length === 0) {
  process.exitCode = reportProblems([
    'toolkit update-project needs GIT_AUTHOR_NAME and PROJECT_FOLDER',
  ]);
} else {
  const commit = commandText(TOOLKIT_ROOT, 'git', ['rev-parse', 'HEAD']);
  const previousCommit = pinnedCommit(projectFolder);
  if (previousCommit == null) {
    process.exitCode = reportProblems(['package.json does not pin the toolkit to a commit']);
  } else if (previousCommit === commit) {
    print('the project already has this version of the toolkit');
  } else {
    updateProject(commit, previousCommit);
  }
}

type PullRequestBranch = { branch: string; number: string };
