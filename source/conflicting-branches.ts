import { isRecord } from '#source/json-values';

export function conflictingBranches(
  pullRequests: ReadonlyArray<ListedPullRequest>,
): ReadonlyArray<string> {
  const branches: string[] = [];
  for (const { headRefName, isCrossRepository, isDraft, mergeable } of pullRequests) {
    if (isCrossRepository || isDraft || mergeable !== 'CONFLICTING') {
      continue;
    }
    branches.push(headRefName);
  }
  return branches;
}

export function isMergeabilityKnown(pullRequests: ReadonlyArray<ListedPullRequest>): boolean {
  return pullRequests.every(({ mergeable }) => mergeable !== 'UNKNOWN');
}

export function listedPullRequests(value: unknown): ReadonlyArray<ListedPullRequest> {
  const pullRequests: ListedPullRequest[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    if (!isRecord(item) || typeof item.headRefName !== 'string') {
      continue;
    }
    pullRequests.push({
      headRefName: item.headRefName,
      isCrossRepository: item.isCrossRepository === true,
      isDraft: item.isDraft === true,
      mergeable: String(item.mergeable),
    });
  }
  return pullRequests;
}

export type ListedPullRequest = {
  headRefName: string;
  isCrossRepository: boolean;
  isDraft: boolean;
  mergeable: string;
};
