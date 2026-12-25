import { expect, test } from 'vitest';
import {
  mainCommitOf,
  openPullRequestCount,
  openPullRequests,
  workflowRuns,
} from '#source/merge-candidates';

const pullRequest = {
  body: 'One sentence.',
  commits: {
    nodes: [
      {
        commit: {
          statusCheckRollup: {
            contexts: {
              nodes: [
                {
                  checkSuite: { workflowRun: { workflow: { name: 'CI' } } },
                  conclusion: 'SUCCESS',
                  name: 'all-checks',
                  startedAt: '2026-12-18T10:00:00Z',
                  status: 'COMPLETED',
                },
                { context: 'deploy', state: 'PENDING' },
                { context: 'preview', state: 'FAILURE' },
              ],
              totalCount: 3,
            },
          },
        },
      },
    ],
  },
  headRefName: 'fix/notice',
  headRefOid: 'a1b2c3d',
  isCrossRepository: false,
  isDraft: false,
  mergeable: 'MERGEABLE',
  number: 7,
  reviewThreads: { nodes: [{ isResolved: true }, { isResolved: false }], totalCount: 2 },
  title: 'fix: lower the notice',
};

test('the answer of GitHub becomes the list of open pull requests', () => {
  const answer = listing(pullRequest);
  expect(mainCommitOf(answer)).toBe('f00dcafe');
  expect(openPullRequestCount(answer)).toBe(1);
  expect(openPullRequests(answer)).toStrictEqual([
    {
      contexts: [
        {
          conclusion: 'SUCCESS',
          name: 'all-checks',
          startedAt: '2026-12-18T10:00:00Z',
          status: 'COMPLETED',
          workflowName: 'CI',
        },
        {
          conclusion: 'PENDING',
          name: 'deploy',
          startedAt: null,
          status: 'PENDING',
          workflowName: null,
        },
        {
          conclusion: 'FAILURE',
          name: 'preview',
          startedAt: null,
          status: 'COMPLETED',
          workflowName: null,
        },
      ],
      description: 'One sentence.',
      hasUnreadPage: false,
      headBranch: 'fix/notice',
      headCommit: 'a1b2c3d',
      isCrossRepository: false,
      isDraft: false,
      mergeable: 'MERGEABLE',
      number: 7,
      openThreadCount: 1,
      title: 'fix: lower the notice',
    },
  ]);
});

test('what the answer leaves out never makes a pull request ready', () => {
  expect(mainCommitOf({ errors: [] })).toBeNull();
  expect(openPullRequestCount({ errors: [] })).toBe(0);
  expect(openPullRequests({ errors: [] })).toStrictEqual([]);
  expect(openPullRequests(listing({}))).toStrictEqual([
    {
      contexts: [],
      description: '',
      hasUnreadPage: true,
      headBranch: '',
      headCommit: '',
      isCrossRepository: true,
      isDraft: true,
      mergeable: '',
      number: 0,
      openThreadCount: 0,
      title: '',
    },
  ]);
  const { reviewThreads } = pullRequest;
  const [withMoreThreads] = openPullRequests(
    listing({ ...pullRequest, reviewThreads: { ...reviewThreads, totalCount: 101 } }),
  );
  expect(withMoreThreads?.hasUnreadPage).toBe(true);
});

test('the runs of a workflow use the same words as the checks of a pull request', () => {
  const answer = {
    workflow_runs: [
      {
        conclusion: 'success',
        name: 'CI',
        run_started_at: '2026-12-18T10:00:00Z',
        status: 'completed',
      },
      { conclusion: null, name: 'Deploy', status: 'in_progress' },
    ],
  };
  expect(workflowRuns(answer)).toStrictEqual([
    {
      conclusion: 'SUCCESS',
      name: 'CI',
      startedAt: '2026-12-18T10:00:00Z',
      status: 'COMPLETED',
      workflowName: null,
    },
    {
      conclusion: null,
      name: 'Deploy',
      startedAt: null,
      status: 'IN_PROGRESS',
      workflowName: null,
    },
  ]);
  expect(workflowRuns({ message: 'Not Found' })).toStrictEqual([]);
});

function listing(node: unknown): unknown {
  return {
    data: {
      repository: {
        pullRequests: { nodes: [node], totalCount: 1 },
        ref: { target: { oid: 'f00dcafe' } },
      },
    },
  };
}
