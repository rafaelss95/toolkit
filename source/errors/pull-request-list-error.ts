export class PullRequestListError extends Error {
  constructor(statusNumber: number) {
    super(`GitHub did not list the pull requests and answered ${String(statusNumber)}.`);
    this.name = 'PullRequestListError';
  }
}
