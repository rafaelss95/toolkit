const UNDO_BRANCH_PREFIX = 'revert/';

export function undoBranchName(commit: string): string {
  return `${UNDO_BRANCH_PREFIX}${commit}`;
}
