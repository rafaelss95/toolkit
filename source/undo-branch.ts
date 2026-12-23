const undoBranchPrefix = 'revert/';

export function undoBranchName(commit: string): string {
  return `${undoBranchPrefix}${commit}`;
}
