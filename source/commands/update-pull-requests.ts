import type { ListedPullRequest } from '#source/conflicting-branches';
import { reportProblems } from '#source/checks/report';
import {
  conflictingBranches,
  isMergeabilityKnown,
  listedPullRequests,
} from '#source/conflicting-branches';
import { commandText, runCommand } from '#source/shell';

const maximumAttemptCount = 12;
const pauseInSeconds = 10;
const { GITHUB_REPOSITORY: repository = '', UPDATE_WORKFLOW: workflow = 'update-branch.yml' } =
  process.env;
const root = process.cwd();

function readPullRequests(attemptNumber = 1): ReadonlyArray<ListedPullRequest> {
  const text = commandText({
    parameters: [
      'pr',
      'list',
      '--base=main',
      '--json=headRefName,isCrossRepository,isDraft,mergeable',
      '--limit=100',
      `--repo=${repository}`,
    ],
    program: 'gh',
    root,
  });
  const pullRequests = listedPullRequests(JSON.parse(text));
  if (isMergeabilityKnown(pullRequests) || attemptNumber === maximumAttemptCount) {
    return pullRequests;
  }
  runCommand({ parameters: [String(pauseInSeconds)], program: 'sleep', root });
  return readPullRequests(attemptNumber + 1);
}

if (repository.length === 0) {
  process.exitCode = reportProblems(['toolkit update-pull-requests needs GITHUB_REPOSITORY']);
} else {
  for (const branch of conflictingBranches(readPullRequests())) {
    process.stdout.write(`${branch} conflicts with main\n`);
    runCommand({
      parameters: [
        'workflow',
        'run',
        workflow,
        `--raw-field=branch=${branch}`,
        '--ref=main',
        `--repo=${repository}`,
      ],
      program: 'gh',
      root,
    });
  }
}
