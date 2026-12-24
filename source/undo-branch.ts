export function undoBranchName(commit: string): string {
  return `revert/${commit}`;
}
