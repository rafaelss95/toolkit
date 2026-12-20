import { expect, test } from 'vitest';
import { mainCommitOf, openPullRequests, workflowRuns } from '#source/merge-candidates';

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
  expect(openPullRequests(answer)).toEqual([
    {
      contexts: [
        {
          conclusion: 'SUCCESS',
          name: 'all-checks',
          startedAt: '2026-12-18T10:00:00Z',
          status: 'COMPLETED',
        },
        { conclusion: 'PENDING', name: 'deploy', startedAt: null, status: 'PENDING' },
        { conclusion: 'FAILURE', name: 'preview', startedAt: null, status: 'COMPLETED' },
      ],
      description: 'One sentence.',
      hasUnreadPage: false,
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
  expect(openPullRequests({ errors: [] })).toEqual([]);
  expect(openPullRequests(listing({}))).toEqual([
    {
      contexts: [],
      description: '',
      hasUnreadPage: true,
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
  expect(workflowRuns(answer)).toEqual([
    { conclusion: 'SUCCESS', name: 'CI', startedAt: '2026-12-18T10:00:00Z', status: 'COMPLETED' },
    { conclusion: null, name: 'Deploy', startedAt: null, status: 'IN_PROGRESS' },
  ]);
  expect(workflowRuns({ message: 'Not Found' })).toEqual([]);
});

function listing(node: unknown): unknown {
  return {
    data: { repository: { pullRequests: { nodes: [node] }, ref: { target: { oid: 'f00dcafe' } } } },
  };
}
