import { hasWorkToPush, screenshotChangesOf } from '#source/branch-update';
import { reportProblems } from '#source/checks/report';
import { SAME_LOOK_TEXT, screenshotReport } from '#source/screenshot-report';
import { commandLines, commandText, isCommandSuccessful, runCommand } from '#source/shell';

const { BRANCH: branch = '', GITHUB_REPOSITORY: repository = '' } = process.env;
const branchRef = `origin/${branch}`;
const root = process.cwd();

function pullRequestNumbers(): ReadonlyArray<string> {
  return commandLines({
    parameters: [
      'pr',
      'list',
      `--head=${branch}`,
      '--jq=.[] | select(.isCrossRepository | not) | .number',
      '--json=isCrossRepository,number',
    ],
    program: 'gh',
    root,
  });
}

function commentOnPullRequests(afterRef: string): void {
  const report = screenshotReport({ ...screenshotChangesOf(root, afterRef), afterRef, repository });
  const commentParameters =
    report == null
      ? ['--body', SAME_LOOK_TEXT, '--edit-last']
      : ['--body', report, '--create-if-none', '--edit-last'];
  for (const pullRequestNumber of pullRequestNumbers()) {
    const hasCommented = isCommandSuccessful({
      parameters: ['pr', 'comment', pullRequestNumber, ...commentParameters],
      program: 'gh',
      root,
    });
    process.stdout.write(`#${pullRequestNumber} ${hasCommented ? 'has' : 'has no'} comment\n`);
  }
}

function pushBranch(): void {
  const isPushing = hasWorkToPush(root, branchRef);
  const parameters = ['rev-parse', isPushing ? 'HEAD' : branchRef];
  commentOnPullRequests(commandText({ parameters, program: 'git', root }));
  if (isPushing) {
    runCommand({ parameters: ['push', 'origin', `HEAD:${branch}`], program: 'git', root });
  }
}

if (branch.length === 0 || repository.length === 0) {
  process.exitCode = reportProblems(['toolkit push-branch needs BRANCH and GITHUB_REPOSITORY']);
} else {
  pushBranch();
}
