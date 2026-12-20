import type { GitHubAnswer } from '#source/github';
import type { PullRequest } from '#source/merge-readiness';
import { reportProblems } from '#source/checks/report';
import { gitHubAnswer } from '#source/github';
import { textAt } from '#source/json-values';
import {
  mainCommitOf,
  OPEN_PULL_REQUESTS_QUERY,
  openPullRequests,
  workflowRuns,
} from '#source/merge-candidates';
import { mergeMessage } from '#source/merge-message';
import { waitingReasons, workflowStates } from '#source/merge-readiness';

const { GITHUB_REPOSITORY, GITHUB_TOKEN, MERGE_TOKEN = '', REQUIRED_WORKFLOWS = '' } = process.env;

function listedNames(text: string): ReadonlyArray<string> {
  return text.split(',').flatMap((name) => (name.trim().length === 0 ? [] : [name.trim()]));
}

async function mergeFirstReady(repository: string, token: string): Promise<ReadonlyArray<string>> {
  const [owner = '', name = ''] = repository.split('/');
  const listing = await gitHubAnswer({
    fields: { query: OPEN_PULL_REQUESTS_QUERY, variables: { name, owner } },
    method: 'POST',
    path: 'graphql',
    token,
  });
  const mainCommit = mainCommitOf(listing.value);
  if (mainCommit == null) {
    return [`GitHub did not list the pull requests, it answered ${String(listing.statusNumber)}`];
  }
  const runs = await gitHubAnswer({
    path: `repos/${repository}/actions/runs?branch=main&head_sha=${mainCommit}&per_page=100`,
    token,
  });
  const mainRuns = workflowStates(listedNames(REQUIRED_WORKFLOWS), workflowRuns(runs.value));
  const readyPullRequests: PullRequest[] = [];
  for (const pullRequest of openPullRequests(listing.value)) {
    const reasons = waitingReasons(pullRequest, mainRuns);
    const state = reasons.length === 0 ? 'is ready' : `waits: ${reasons.join(', ')}`;
    print(`#${String(pullRequest.number)} ${state}`);
    if (reasons.length === 0) {
      readyPullRequests.push(pullRequest);
    }
  }
  const current = await gitHubAnswer({ path: `repos/${repository}/commits/main`, token });
  if (textAt(current.value, ['sha']) !== mainCommit) {
    print('main moved on, so the next run decides');
    return [];
  }
  for (const pullRequest of readyPullRequests) {
    if (await hasMerged(repository, pullRequest)) {
      break;
    }
  }
  return [];
}

async function hasMerged(repository: string, pullRequest: PullRequest): Promise<boolean> {
  const name = `#${String(pullRequest.number)}`;
  if (MERGE_TOKEN.length === 0) {
    print(`${name} stays open, since MERGE_TOKEN is empty`);
    return false;
  }
  const { isSuccessful } = await squash(repository, pullRequest);
  print(`${name} ${isSuccessful ? 'is merged' : 'was refused by GitHub and waits for a person'}`);
  return isSuccessful;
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
    token: MERGE_TOKEN,
  });
}

process.exitCode =
  GITHUB_REPOSITORY == null || GITHUB_TOKEN == null
    ? reportProblems(['toolkit merge needs GITHUB_REPOSITORY and GITHUB_TOKEN'])
    : reportProblems(await mergeFirstReady(GITHUB_REPOSITORY, GITHUB_TOKEN));
