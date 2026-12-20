import type { CheckContext, PullRequest } from '#source/merge-readiness';
import { listAt, numberAt, textAt, valueAt } from '#source/json-values';

const COMPLETED_STATUS_NAME = 'COMPLETED';
const PENDING_STATE_NAME = 'PENDING';
const pendingStates = new Set<string>(['EXPECTED', PENDING_STATE_NAME]);
const rollupKeys = ['commit', 'statusCheckRollup', 'contexts'] as const;
export const OPEN_PULL_REQUESTS_QUERY = `query($name: String!, $owner: String!) {
  repository(name: $name, owner: $owner) {
    pullRequests(baseRefName: "main", first: 100, orderBy: { direction: ASC, field: CREATED_AT }, states: OPEN) { totalCount nodes {
      body headRefName headRefOid isCrossRepository isDraft mergeable number title
      commits(last: 1) { nodes { commit { statusCheckRollup { contexts(first: 100) { totalCount nodes {
        ... on CheckRun { checkSuite { workflowRun { workflow { name } } } conclusion name startedAt status }
        ... on StatusContext { context state }
      } } } } } }
      reviewThreads(first: 100) { nodes { isResolved } totalCount }
    } }
    ref(qualifiedName: "refs/heads/main") { target { oid } }
  }
}`;

export function mainCommitOf(answer: unknown): string | null {
  return textAt(answer, ['data', 'repository', 'ref', 'target', 'oid']);
}

export function openPullRequestCount(answer: unknown): number {
  return numberAt(answer, ['data', 'repository', 'pullRequests', 'totalCount']) ?? 0;
}

export function openPullRequests(answer: unknown): ReadonlyArray<PullRequest> {
  return listAt(answer, ['data', 'repository', 'pullRequests', 'nodes']).map((node) => {
    const [lastCommit = null] = listAt(node, ['commits', 'nodes']);
    const contexts = listAt(lastCommit, [...rollupKeys, 'nodes']);
    const threads = listAt(node, ['reviewThreads', 'nodes']);
    return {
      contexts: contexts.map((context) => contextOf(context)),
      description: textAt(node, ['body']) ?? '',
      hasUnreadPage:
        (numberAt(lastCommit, [...rollupKeys, 'totalCount']) ?? 0) > contexts.length ||
        numberAt(node, ['reviewThreads', 'totalCount']) !== threads.length,
      headBranch: textAt(node, ['headRefName']) ?? '',
      headCommit: textAt(node, ['headRefOid']) ?? '',
      isCrossRepository: valueAt(node, ['isCrossRepository']) !== false,
      isDraft: valueAt(node, ['isDraft']) !== false,
      mergeable: textAt(node, ['mergeable']) ?? '',
      number: numberAt(node, ['number']) ?? 0,
      openThreadCount: threads.filter((thread) => valueAt(thread, ['isResolved']) !== true).length,
      title: textAt(node, ['title']) ?? '',
    };
  });
}

export function workflowRuns(answer: unknown): ReadonlyArray<CheckContext> {
  return listAt(answer, ['workflow_runs']).map((run) => ({
    conclusion: textAt(run, ['conclusion'])?.toUpperCase() ?? null,
    name: textAt(run, ['name']) ?? '',
    startedAt: textAt(run, ['run_started_at']),
    status: (textAt(run, ['status']) ?? '').toUpperCase(),
    workflowName: null,
  }));
}

function contextOf(context: unknown): CheckContext {
  const state = textAt(context, ['state']);
  if (state == null) {
    return {
      conclusion: textAt(context, ['conclusion']),
      name: textAt(context, ['name']) ?? '',
      startedAt: textAt(context, ['startedAt']),
      status: textAt(context, ['status']) ?? '',
      workflowName: textAt(context, ['checkSuite', 'workflowRun', 'workflow', 'name']),
    };
  }
  return {
    conclusion: state,
    name: textAt(context, ['context']) ?? '',
    startedAt: null,
    status: pendingStates.has(state) ? PENDING_STATE_NAME : COMPLETED_STATUS_NAME,
    workflowName: null,
  };
}
