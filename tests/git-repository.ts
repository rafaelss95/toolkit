import { execFileSync } from 'node:child_process';

export const gitAuthor = {
  GIT_AUTHOR_EMAIL: 'someone@example.com',
  GIT_AUTHOR_NAME: 'Someone',
  GIT_COMMITTER_EMAIL: 'someone@example.com',
  GIT_COMMITTER_NAME: 'Someone',
} as const;

export function commitAll(root: string, message: string): void {
  git(root, ['add', '--all']);
  git(root, ['commit', '--message', message, '--quiet']);
}

export function git(
  root: string,
  parameters: ReadonlyArray<string>,
  environment: Readonly<Record<string, string>> = gitAuthor,
): string {
  return execFileSync('git', [...parameters], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...environment },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}

export function startRepository(root: string): void {
  git(root, ['init', '--initial-branch=main', '--quiet']);
  commitAll(root, 'feat: start');
}

export function startRepositoryWithOrigin(root: string, originRoot: string): void {
  git(originRoot, ['init', '--bare', '--initial-branch=main', '--quiet']);
  startRepository(root);
  git(root, ['remote', 'add', 'origin', originRoot]);
}
