import { isConventionalCommitSubject } from '#source/checks/commit-type';
import { undoBranchName } from '#source/undo-branch';

export enum CheckState {
  FAILED = 'failed',
  PASSED = 'passed',
  RUNNING = 'running',
}

const ALL_CHECKS_NAME = 'all-checks';
const COMPLETED_STATUS_NAME = 'COMPLETED';
const LATEST_START_TEXT = '9999';
const MERGEABLE_STATE_NAME = 'MERGEABLE';
const MERGE_JOB_NAME = 'merge-ready-pull-request';
const REVERT_TITLE_PREFIX = 'revert';
const SUCCESS_CONCLUSION_NAME = 'SUCCESS';
const passingConclusions = new Set<string>(['NEUTRAL', 'SKIPPED', SUCCESS_CONCLUSION_NAME]);

export function checkState(contexts: ReadonlyArray<CheckContext>): CheckState {
  let isRunning = false;
  for (const { conclusion, status } of latestContexts(contexts)) {
    if (status !== COMPLETED_STATUS_NAME) {
      isRunning = true;
      continue;
    }
    if (conclusion == null || !passingConclusions.has(conclusion)) {
      return CheckState.FAILED;
    }
  }
  return isRunning ? CheckState.RUNNING : CheckState.PASSED;
}

export function waitingReasons(
  {
    contexts,
    hasUnreadPage,
    headBranch,
    isCrossRepository,
    isDraft,
    mergeable,
    openThreadCount,
    title,
  }: PullRequest,
  { commit, isSiteBroken, runs }: MainBranch,
): ReadonlyArray<string> {
  const isUndo = headBranch === undoBranchName(commit);
  const hasPassedAllChecks = latestContexts(contexts).some(
    ({ conclusion, name }) => name === ALL_CHECKS_NAME && conclusion === SUCCESS_CONCLUSION_NAME,
  );
  const reasons = [
    { isWaiting: isDraft, text: 'it is a draft' },
    { isWaiting: isCrossRepository, text: 'it comes from another repository' },
    {
      isWaiting: !isConventionalCommitSubject(title),
      text: 'its title is not a Conventional Commit',
    },
    {
      isWaiting: !isUndo && title.startsWith(REVERT_TITLE_PREFIX),
      text: 'a person decides on a revert',
    },
    {
      isWaiting: isUndo && !isSiteBroken,
      text: 'the live site works, so there is nothing to undo',
    },
    runs.map(({ state, workflowName }) => ({
      isWaiting: !isUndo && state !== CheckState.PASSED,
      text: `${workflowName} of main ${stateText(state)}`,
    })),
    { isWaiting: mergeable !== MERGEABLE_STATE_NAME, text: 'it conflicts with main' },
    { isWaiting: checkState(contexts) !== CheckState.PASSED, text: 'a check failed or still runs' },
    { isWaiting: !hasPassedAllChecks, text: `${ALL_CHECKS_NAME} did not pass` },
    { isWaiting: hasUnreadPage, text: 'it has more checks or comments than one page' },
    { isWaiting: !isUndo && openThreadCount > 0, text: 'a review comment is open' },
  ].flat();
  return reasons.flatMap(({ isWaiting, text }) => (isWaiting ? [text] : []));
}

export function workflowStates(
  workflowNames: ReadonlyArray<string>,
  runs: ReadonlyArray<CheckContext>,
): ReadonlyArray<WorkflowState> {
  return workflowNames.map((workflowName) => {
    const workflowRuns = runs.filter(({ name }) => name === workflowName);
    return {
      state: workflowRuns.length === 0 ? CheckState.RUNNING : checkState(workflowRuns),
      workflowName,
    };
  });
}

function latestContexts(contexts: ReadonlyArray<CheckContext>): ReadonlyArray<CheckContext> {
  const latest = new Map<string, CheckContext>();
  for (const context of contexts) {
    const { name, workflowName } = context;
    const key = `${workflowName ?? ''} / ${name}`;
    const previous = latest.get(key);
    if (
      name.split(' / ').at(-1) === MERGE_JOB_NAME ||
      (previous != null && startOf(context) < startOf(previous))
    ) {
      continue;
    }
    latest.set(key, context);
  }
  return [...latest.values()];
}

function stateText(state: CheckState): string {
  switch (state) {
    case CheckState.FAILED:
      return 'failed';
    case CheckState.PASSED:
      return 'passed';
    case CheckState.RUNNING:
      return 'still runs';
  }
}

function startOf({ startedAt, status }: CheckContext): string {
  if (startedAt != null) {
    return startedAt;
  }
  return status === COMPLETED_STATUS_NAME ? '' : LATEST_START_TEXT;
}

export type CheckContext = {
  conclusion: string | null;
  name: string;
  startedAt: string | null;
  status: string;
  workflowName: string | null;
};

export type MainBranch = {
  commit: string;
  isSiteBroken: boolean;
  runs: ReadonlyArray<WorkflowState>;
};

export type PullRequest = {
  contexts: ReadonlyArray<CheckContext>;
  description: string;
  hasUnreadPage: boolean;
  headBranch: string;
  headCommit: string;
  isCrossRepository: boolean;
  isDraft: boolean;
  mergeable: string;
  number: number;
  openThreadCount: number;
  title: string;
};

export type WorkflowState = { state: CheckState; workflowName: string };
