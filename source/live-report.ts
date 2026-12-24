import { commandLines, commandText, isCommandSuccessful, runCommand } from '#source/shell';
import { undoBranchName } from '#source/undo-branch';

const ISSUE_TITLE = 'The live site needs attention';
const MAXIMUM_ATTEMPT_COUNT = 60;
const PAUSE_IN_SECONDS = 10;

export function closeLiveIssue(root: string): void {
  for (const number of liveIssueNumbers(root)) {
    runCommand(root, 'gh', ['issue', 'close', number, '--comment', 'The site is right again.']);
  }
}

export function closeUndo(root: string): void {
  for (const number of undoNumbers(root)) {
    runCommand(root, 'gh', [
      'pr',
      'close',
      number,
      '--comment',
      'The site works again.',
      '--delete-branch',
    ]);
  }
}

export function hasLiveIssue(root: string): boolean {
  return liveIssueNumbers(root).length > 0;
}

export function openLiveIssue(root: string, body: string): void {
  const [number] = liveIssueNumbers(root);
  if (number == null) {
    openIssue(root, ISSUE_TITLE, body);
    return;
  }
  runCommand(root, 'gh', ['issue', 'edit', number, '--body', body]);
}

export function isDeployed(root: string, deployCheck: string): boolean {
  const filter = `.check_runs[] | select(.name | startswith("${deployCheck}")) | .status`;
  const address = `repos/{owner}/{repo}/commits/${lastCommit(root)}/check-runs?per_page=100`;
  const parameters = ['api', address, '--jq', filter];
  const states = commandLines(root, 'gh', parameters);
  return states.length > 0 && states.every((state) => state === 'completed');
}

export function undoLastMerge(root: string, body: string): void {
  const commit = lastCommit(root);
  const branch = undoBranchName(commit);
  const [mainReference = ''] = commandLines(root, 'git', [
    'ls-remote',
    'origin',
    'refs/heads/main',
  ]);
  if (undoNumbers(root).length > 0 || !mainReference.startsWith(commit)) {
    process.stdout.write('the undo is already open, or main moved on\n');
    return;
  }
  const subject = commandText(root, 'git', ['log', '-1', '--format=%s']);
  const title = `revert: ${subject}`;
  const hasBranch = isCommandSuccessful(root, 'git', [
    'ls-remote',
    '--exit-code',
    'origin',
    branch,
  ]);
  const hasOpened =
    (hasBranch || hasPushedUndo(root, branch, title)) &&
    isCommandSuccessful(root, 'gh', [
      'pr',
      'create',
      '--base=main',
      `--body=${body}`,
      `--head=${branch}`,
      `--title=${title}`,
    ]);
  if (!hasOpened) {
    openIssue(root, 'Undo the last merge by hand', `${commit} broke the site.\n\n${body}`);
    return;
  }
  if (!hasBranch) {
    startChecks(root, branch);
  }
}

export function hasDeployEnded(root: string, deployCheck: string, attemptNumber = 1): boolean {
  if (isDeployed(root, deployCheck)) {
    return true;
  } else if (attemptNumber === MAXIMUM_ATTEMPT_COUNT) {
    return false;
  }
  runCommand(root, 'sleep', [String(PAUSE_IN_SECONDS)]);
  return hasDeployEnded(root, deployCheck, attemptNumber + 1);
}

function hasPushedUndo(root: string, branch: string, title: string): boolean {
  runCommand(root, 'git', ['switch', '--create', branch]);
  runCommand(root, 'git', ['revert', '--no-commit', 'HEAD']);
  runCommand(root, 'git', ['commit', '--message', title]);
  return isCommandSuccessful(root, 'git', ['push', 'origin', branch]);
}

function lastCommit(root: string): string {
  return commandText(root, 'git', ['rev-parse', 'HEAD']);
}

function liveIssueNumbers(root: string): ReadonlyArray<string> {
  const filter = `.[] | select(.title == "${ISSUE_TITLE}") | .number`;
  return commandLines(root, 'gh', [
    'issue',
    'list',
    '--json=number,title',
    '--limit=100',
    '--jq',
    filter,
  ]);
}

function openIssue(root: string, title: string, body: string): void {
  const owner = process.env.GITHUB_REPOSITORY_OWNER ?? '@me';
  runCommand(root, 'gh', [
    'issue',
    'create',
    `--assignee=${owner}`,
    `--body=${body}`,
    `--title=${title}`,
  ]);
}

function startChecks(root: string, branch: string): void {
  const message = 'ci: start the checks of the undo';
  runCommand(root, 'git', ['commit', '--allow-empty', '--message', message]);
  runCommand(root, 'git', ['push', 'origin', branch]);
}

function undoNumbers(root: string): ReadonlyArray<string> {
  const filter = `.[] | select(.headRefName | test("^revert/[0-9a-f]{40}$")) | .number`;
  return commandLines(root, 'gh', [
    'pr',
    'list',
    '--json=headRefName,number',
    '--limit=100',
    '--jq',
    filter,
  ]);
}
