import { commandLines, commandText, isCommandSuccessful, runCommand } from '#source/shell';

const ISSUE_TITLE = 'The live site needs attention';
const MAXIMUM_ATTEMPT_COUNT = 60;
const PAUSE_IN_SECONDS = 10;

export function closeLiveIssue(root: string): void {
  for (const number of liveIssueNumbers(root)) {
    gh(root, ['issue', 'close', number, '--comment', 'The site is right again.']);
  }
}

export function closeUndo(root: string): void {
  const branch = undoBranchName(lastCommit(root));
  const numbers = commandLines({
    parameters: ['pr', 'list', `--head=${branch}`, '--json=number', '--jq=.[].number'],
    program: 'gh',
    root,
  });
  for (const number of numbers) {
    gh(root, ['pr', 'close', number, '--comment', 'The site works again.', '--delete-branch']);
  }
}

export function openLiveIssue(root: string, body: string): void {
  const [number] = liveIssueNumbers(root);
  if (number == null) {
    openIssue(root, ISSUE_TITLE, body);
    return;
  }
  gh(root, ['issue', 'edit', number, '--body', body]);
}

export function isDeployed(root: string, deployCheck: string): boolean {
  const filter = `.check_runs[] | select(.name | startswith("${deployCheck}")) | .status`;
  const address = `repos/{owner}/{repo}/commits/${lastCommit(root)}/check-runs`;
  const parameters = ['api', address, '--jq', filter];
  return commandText({ parameters, program: 'gh', root }) === 'completed';
}

export function undoLastMerge(root: string, body: string): void {
  const commit = lastCommit(root);
  const branch = undoBranchName(commit);
  const isOpen = isGitSuccessful(root, ['ls-remote', '--exit-code', 'origin', branch]);
  const [mainReference = ''] = commandLines({
    parameters: ['ls-remote', 'origin', 'refs/heads/main'],
    program: 'git',
    root,
  });
  if (isOpen || !mainReference.startsWith(commit)) {
    process.stdout.write('the undo is already open, or main moved on\n');
    return;
  }
  const subject = commandText({ parameters: ['log', '-1', '--format=%s'], program: 'git', root });
  const title = `revert: ${subject}`;
  runCommand({ parameters: ['switch', '--create', branch], program: 'git', root });
  runCommand({ parameters: ['revert', '--no-commit', 'HEAD'], program: 'git', root });
  runCommand({ parameters: ['commit', '--message', title], program: 'git', root });
  const hasOpened =
    isGitSuccessful(root, ['push', 'origin', branch]) &&
    isCommandSuccessful({
      parameters: ['pr', 'create', '--base=main', `--body=${body}`, `--title=${title}`],
      program: 'gh',
      root,
    });
  if (!hasOpened) {
    openIssue(root, 'Undo the last merge by hand', `${commit} broke the site.\n\n${body}`);
    return;
  }
  startChecks(root, branch);
}

export function hasDeployEnded(root: string, deployCheck: string, attemptNumber = 1): boolean {
  if (isDeployed(root, deployCheck)) {
    return true;
  } else if (attemptNumber === MAXIMUM_ATTEMPT_COUNT) {
    return false;
  }
  runCommand({ parameters: [String(PAUSE_IN_SECONDS)], program: 'sleep', root });
  return hasDeployEnded(root, deployCheck, attemptNumber + 1);
}

export function undoBranchName(commit: string): string {
  return `revert/${commit}`;
}

function gh(root: string, parameters: ReadonlyArray<string>): void {
  runCommand({ parameters, program: 'gh', root });
}

function isGitSuccessful(root: string, parameters: ReadonlyArray<string>): boolean {
  return isCommandSuccessful({ parameters, program: 'git', root });
}

function lastCommit(root: string): string {
  return commandText({ parameters: ['rev-parse', 'HEAD'], program: 'git', root });
}

function liveIssueNumbers(root: string): ReadonlyArray<string> {
  const filter = `.[] | select(.title == "${ISSUE_TITLE}") | .number`;
  return commandLines({
    parameters: ['issue', 'list', '--json=number,title', '--limit=100', '--jq', filter],
    program: 'gh',
    root,
  });
}

function openIssue(root: string, title: string, body: string): void {
  const owner = process.env.GITHUB_REPOSITORY_OWNER ?? '@me';
  gh(root, ['issue', 'create', `--assignee=${owner}`, `--body=${body}`, `--title=${title}`]);
}

function startChecks(root: string, branch: string): void {
  const message = 'ci: start the checks of the undo';
  runCommand({
    parameters: ['commit', '--allow-empty', '--message', message],
    program: 'git',
    root,
  });
  runCommand({ parameters: ['push', 'origin', branch], program: 'git', root });
}
