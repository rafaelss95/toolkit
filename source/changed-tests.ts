import { MissingBranchError } from '#source/errors/missing-branch-error';
import { isCommandSuccessful, runCommand } from '#source/shell';

const MAIN_BRANCH_NAME = 'main';

export function changedTestOptions(root: string): ReadonlyArray<string> {
  const name = targetBranchName();
  const reference = `refs/remotes/origin/${name}`;
  if (!hasReference(root, reference)) {
    fetchBranch(root, name, reference);
  }
  return ['--repeat-each=3', `--only-changed=origin/${name}`];
}

function fetchBranch(root: string, name: string, reference: string): void {
  const parameters = ['fetch', '--depth=1', '--quiet', 'origin', `${name}:${reference}`];
  try {
    runCommand(root, 'git', parameters);
  } catch (error) {
    throw new MissingBranchError(name, { cause: error });
  }
}

function hasReference(root: string, reference: string): boolean {
  return isCommandSuccessful(root, 'git', ['rev-parse', '--quiet', '--verify', reference]);
}

function targetBranchName(): string {
  const name = process.env.GITHUB_BASE_REF ?? '';
  return name.length === 0 ? MAIN_BRANCH_NAME : name;
}
