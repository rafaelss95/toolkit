import { hasWorkToPush, screenshotChangesOf } from '#source/branch-update';
import { reportProblems } from '#source/checks/report';
import { SAME_LOOK_TEXT, screenshotReport } from '#source/screenshot-report';
import { commandLines, commandText, isCommandSuccessful, runCommand } from '#source/shell';

const { BRANCH: branch = '', GITHUB_REPOSITORY: repository = '' } = process.env;
const BRANCH_REF = `origin/${branch}`;
const ROOT = process.cwd();

function pullRequestNumbers(): ReadonlyArray<string> {
  return commandLines(ROOT, 'gh', [
    'pr',
    'list',
    `--head=${branch}`,
    '--jq=.[] | select(.isCrossRepository | not) | .number',
    '--json=isCrossRepository,number',
  ]);
}

function commentOnPullRequests(afterRef: string): void {
  const report = screenshotReport({ ...screenshotChangesOf(ROOT, afterRef), afterRef, repository });
  const commentParameters =
    report == null
      ? ['--body', SAME_LOOK_TEXT, '--edit-last']
      : ['--body', report, '--create-if-none', '--edit-last'];
  for (const pullRequestNumber of pullRequestNumbers()) {
    const hasCommented = isCommandSuccessful(ROOT, 'gh', [
      'pr',
      'comment',
      pullRequestNumber,
      ...commentParameters,
    ]);
    process.stdout.write(`#${pullRequestNumber} ${hasCommented ? 'has' : 'has no'} comment\n`);
  }
}

function pushBranch(): void {
  const isPushing = hasWorkToPush(ROOT, BRANCH_REF);
  const parameters = ['rev-parse', isPushing ? 'HEAD' : BRANCH_REF];
  commentOnPullRequests(commandText(ROOT, 'git', parameters));
  if (isPushing) {
    runCommand(ROOT, 'git', ['push', 'origin', `HEAD:${branch}`]);
  }
}

if (branch.length === 0 || repository.length === 0) {
  process.exitCode = reportProblems(['toolkit push-branch needs BRANCH and GITHUB_REPOSITORY']);
} else {
  pushBranch();
}
