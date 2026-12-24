import { MissingBranchError } from '#source/errors/missing-branch-error';
import { isCommandSuccessful } from '#source/shell';

const MAIN_BRANCH_NAME = 'main';

export function newTestOption(root: string): string {
  const name = targetBranchName();
  if (!hasBranch(root, name)) {
    throw new MissingBranchError(name);
  }
  return `--only-changed=origin/${name}`;
}

function targetBranchName(): string {
  const name = process.env.GITHUB_BASE_REF ?? '';
  return name.length === 0 ? MAIN_BRANCH_NAME : name;
}

function hasBranch(root: string, name: string): boolean {
  const reference = `refs/remotes/origin/${name}`;
  const checks = [
    ['rev-parse', '--quiet', '--verify', reference],
    ['fetch', '--depth=1', '--quiet', 'origin', `${name}:${reference}`],
  ];
  return checks.some((parameters) => isCommandSuccessful({ parameters, program: 'git', root }));
}
