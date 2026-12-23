import type { GitHubAnswer } from '#source/github';
import type { PullRequest } from '#source/merge-readiness';
import { reportProblems } from '#source/checks/report';
import { configurationAt } from '#source/configuration';
import { PullRequestListError } from '#source/errors/pull-request-list-error';
import { gitHubAnswer } from '#source/github';
import { lastingProblems } from '#source/live-request';
import { hasSiteProblem } from '#source/live-site';
import {
  mainCommitOf,
  OPEN_PULL_REQUESTS_QUERY,
  openPullRequestCount,
  openPullRequests,
  workflowRuns,
} from '#source/merge-candidates';
import { mergeMessage } from '#source/merge-message';
import { waitingReasons, workflowStates } from '#source/merge-readiness';
import { undoBranchName } from '#source/undo-branch';

const {
  GITHUB_REPOSITORY,
  GITHUB_TOKEN,
  PROJECT_FOLDER = '.',
  TOOLKIT_TOKEN = '',
  REQUIRED_WORKFLOWS = '',
} = process.env;

function listedNames(text: string): ReadonlyArray<string> {
  return text.split(',').flatMap((name) => (name.trim().length === 0 ? [] : [name.trim()]));
}

async function mergeFirstReady(repository: string, token: string): Promise<void> {
  const listing = await readListing(repository, token);
  if (listing.openCount > listing.candidates.length) {
    print(`only the oldest ${String(listing.candidates.length)} open pull requests were read`);
  }
  for (const { pullRequest, reasons } of listing.candidates) {
    const state = reasons.length === 0 ? 'is ready' : `waits: ${reasons.join(', ')}`;
    print(`#${String(pullRequest.number)} ${state}`);
  }
  for (const { pullRequest, reasons } of listing.candidates) {
    if (reasons.length === 0 && (await hasMergedNow(repository, token, pullRequest.number))) {
      break;
    }
  }
}

async function hasMergedNow(
  repository: string,
  token: string,
  pullRequestNumber: number,
): Promise<boolean> {
  const { candidates } = await readListing(repository, token);
  const current = candidates.find(({ pullRequest }) => pullRequest.number === pullRequestNumber);
  if (current == null || current.reasons.length > 0) {
    print(`#${String(pullRequestNumber)} changed meanwhile, so the next run decides`);
    return false;
  }
  return hasMerged(repository, current.pullRequest);
}

async function readListing(repository: string, token: string): Promise<Listing> {
  const [owner = '', name = ''] = repository.split('/');
  const { statusNumber, value } = await gitHubAnswer({
    fields: { query: OPEN_PULL_REQUESTS_QUERY, variables: { name, owner } },
    method: 'POST',
    path: 'graphql',
    token,
  });
  const mainCommit = mainCommitOf(value);
  if (mainCommit == null) {
    throw new PullRequestListError(statusNumber);
  }
  const runs = await gitHubAnswer({
    path: `repos/${repository}/actions/runs?branch=main&head_sha=${mainCommit}&per_page=100`,
    token,
  });
  const pullRequests = openPullRequests(value);
  const hasUndo = pullRequests.some(({ headBranch }) => headBranch === undoBranchName(mainCommit));
  const main = {
    commit: mainCommit,
    isSiteBroken: hasUndo && (await isSiteBroken()),
    runs: workflowStates(listedNames(REQUIRED_WORKFLOWS), workflowRuns(runs.value)),
  };
  return {
    candidates: pullRequests.map((pullRequest) => ({
      pullRequest,
      reasons: waitingReasons(pullRequest, main),
    })),
    openCount: openPullRequestCount(value),
  };
}

async function hasMerged(repository: string, pullRequest: PullRequest): Promise<boolean> {
  const name = `#${String(pullRequest.number)}`;
  if (TOOLKIT_TOKEN.length === 0) {
    print(`${name} stays open, since TOOLKIT_TOKEN is empty`);
    return false;
  }
  const { isSuccessful } = await squash(repository, pullRequest);
  print(`${name} ${isSuccessful ? 'is merged' : 'was refused by GitHub and waits for a person'}`);
  return isSuccessful;
}

async function isSiteBroken(): Promise<boolean> {
  const { liveSite } = configurationAt(PROJECT_FOLDER);
  if (liveSite == null) {
    return false;
  }
  return hasSiteProblem(await lastingProblems(PROJECT_FOLDER, { ...liveSite, script: null }));
}

function print(line: string): void {
  process.stdout.write(`${line}\n`);
}

function squash(
  repository: string,
  { description, headCommit, number, title }: PullRequest,
): Promise<GitHubAnswer> {
  return gitHubAnswer({
    fields: {
      commit_message: mergeMessage(description),
      commit_title: `${title} (#${String(number)})`,
      merge_method: 'squash',
      sha: headCommit,
    },
    method: 'PUT',
    path: `repos/${repository}/pulls/${String(number)}/merge`,
    token: TOOLKIT_TOKEN,
  });
}

if (GITHUB_REPOSITORY == null || GITHUB_TOKEN == null) {
  process.exitCode = reportProblems(['toolkit merge needs GITHUB_REPOSITORY and GITHUB_TOKEN']);
} else {
  await mergeFirstReady(GITHUB_REPOSITORY, GITHUB_TOKEN);
}

type Candidate = { pullRequest: PullRequest; reasons: ReadonlyArray<string> };

type Listing = { candidates: ReadonlyArray<Candidate>; openCount: number };
