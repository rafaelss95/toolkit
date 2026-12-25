import { expect, test } from 'vitest';
import type { CheckContext, MainBranch, PullRequest } from '#source/merge-readiness';
import { CheckState, checkState, waitingReasons, workflowStates } from '#source/merge-readiness';

const MAIN_COMMIT = 'f00dcafe';
const mainRuns: MainBranch = {
  commit: MAIN_COMMIT,
  isSiteBroken: false,
  runs: [{ state: CheckState.PASSED, workflowName: 'CI' }],
};
const allChecks = context({ name: 'all-checks', startedAt: '2026-12-18T10:00:00Z' });
const ready: PullRequest = {
  contexts: [allChecks, context({ conclusion: 'NEUTRAL', name: 'Review bot' })],
  description: 'One sentence.',
  hasUnreadPage: false,
  headBranch: 'fix/notice',
  headCommit: 'a1b2c3d',
  isCrossRepository: false,
  isDraft: false,
  mergeable: 'MERGEABLE',
  number: 1,
  openThreadCount: 0,
  title: 'fix: lower the notice',
};

test('a pull request with everything passed and answered is ready', () => {
  expect(waitingReasons(ready, mainRuns)).toStrictEqual([]);
});

test('a pull request waits for each thing that is still open', () => {
  expect(waitingReasons({ ...ready, isDraft: true }, mainRuns)).toStrictEqual(['it is a draft']);
  expect(waitingReasons({ ...ready, isCrossRepository: true }, mainRuns)).toStrictEqual([
    'it comes from another repository',
  ]);
  expect(waitingReasons({ ...ready, title: 'Lower the notice' }, mainRuns)).toStrictEqual([
    'its title is not a Conventional Commit',
  ]);
  expect(waitingReasons({ ...ready, title: 'revert: lower the notice' }, mainRuns)).toStrictEqual([
    'a person decides on a revert',
  ]);
  expect(waitingReasons({ ...ready, mergeable: 'CONFLICTING' }, mainRuns)).toStrictEqual([
    'it conflicts with main',
  ]);
  expect(waitingReasons({ ...ready, hasUnreadPage: true }, mainRuns)).toStrictEqual([
    'it has more checks or comments than one page',
  ]);
  expect(waitingReasons({ ...ready, openThreadCount: 1 }, mainRuns)).toStrictEqual([
    'a review comment is open',
  ]);
  expect(waitingReasons({ ...ready, contexts: [] }, mainRuns)).toStrictEqual([
    'all-checks did not pass',
  ]);
});

test('a pull request waits while main is broken or still runs', () => {
  expect(
    waitingReasons(ready, {
      ...mainRuns,
      runs: [
        { state: CheckState.RUNNING, workflowName: 'CI' },
        { state: CheckState.FAILED, workflowName: 'Deploy' },
      ],
    }),
  ).toStrictEqual(['CI of main still runs', 'Deploy of main failed']);
});

test('the undo of the last merge goes in by itself while the site stays broken', () => {
  const undo = {
    ...ready,
    headBranch: `revert/${MAIN_COMMIT}`,
    openThreadCount: 1,
    title: 'revert: lower the notice',
  };
  const brokenMain = {
    ...mainRuns,
    isSiteBroken: true,
    runs: [{ state: CheckState.FAILED, workflowName: 'CI' }],
  };
  expect(waitingReasons(undo, brokenMain)).toStrictEqual([]);
  expect(waitingReasons(undo, { ...brokenMain, isSiteBroken: false })).toStrictEqual([
    'the live site works, so there is nothing to undo',
  ]);
  expect(waitingReasons({ ...undo, headBranch: 'revert/0ldc0mm1t' }, brokenMain)).toStrictEqual([
    'a person decides on a revert',
    'CI of main failed',
    'a review comment is open',
  ]);
  expect(waitingReasons({ ...undo, contexts: [] }, brokenMain)).toStrictEqual([
    'all-checks did not pass',
  ]);
});

test('a workflow without a run on main counts as still running', () => {
  const runs = [
    context({ name: 'CI', startedAt: '2026-12-18T11:00:00Z' }),
    context({ conclusion: 'FAILURE', name: 'CI', startedAt: '2026-12-18T10:00:00Z' }),
    context({ conclusion: 'FAILURE', name: 'Deploy' }),
  ];
  expect(workflowStates(['CI', 'Deploy', 'Screenshots'], runs)).toStrictEqual([
    { state: CheckState.PASSED, workflowName: 'CI' },
    { state: CheckState.FAILED, workflowName: 'Deploy' },
    { state: CheckState.RUNNING, workflowName: 'Screenshots' },
  ]);
});

test('one failed check fails them all and one running check keeps them running', () => {
  const running = context({ conclusion: null, name: 'update', status: 'IN_PROGRESS' });
  const failed = context({ conclusion: 'CANCELLED', name: 'browser' });
  expect(checkState([running, allChecks])).toBe(CheckState.RUNNING);
  expect(checkState([running, failed])).toBe(CheckState.FAILED);
  expect(checkState([])).toBe(CheckState.PASSED);
});

test('only the last run of a check counts, and the merge job never waits for itself', () => {
  const failed = context({
    conclusion: 'FAILURE',
    name: 'all-checks',
    startedAt: '2026-12-18T09:00:00Z',
  });
  const queued = context({ conclusion: null, name: 'all-checks', status: 'QUEUED' });
  const merging = context({
    conclusion: null,
    name: 'merge / merge-ready-pull-request',
    status: 'IN_PROGRESS',
  });
  const waiting = ['a check failed or still runs', 'all-checks did not pass'];
  for (const contexts of [
    [allChecks, failed, merging],
    [failed, merging, allChecks],
  ]) {
    expect(waitingReasons({ ...ready, contexts }, mainRuns)).toStrictEqual([]);
  }
  for (const contexts of [
    [allChecks, queued],
    [queued, allChecks],
  ]) {
    expect(waitingReasons({ ...ready, contexts }, mainRuns)).toStrictEqual(waiting);
  }
});

test('a job of another workflow with the same name never hides a failure', () => {
  const failed = context({ conclusion: 'FAILURE', startedAt: '2026-12-18T09:00:00Z' });
  const passed = context({ startedAt: '2026-12-18T10:00:00Z', workflowName: 'Screenshots' });
  expect(checkState([failed, passed])).toBe(CheckState.FAILED);
  expect(checkState([failed, { ...passed, workflowName: 'CI' }])).toBe(CheckState.PASSED);
});

function context(changes: Partial<CheckContext>): CheckContext {
  return {
    conclusion: 'SUCCESS',
    name: 'check',
    startedAt: null,
    status: 'COMPLETED',
    workflowName: 'CI',
    ...changes,
  };
}
