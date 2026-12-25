import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { runCommand } from '#source/shell';

const installParameters = {
  npm: ['ci'],
  pnpm: ['install', '--frozen-lockfile'],
} as const satisfies Record<string, ReadonlyArray<string>>;
const lockParameters = {
  npm: ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock-only'],
  pnpm: ['install', '--ignore-scripts', '--lockfile-only', '--no-frozen-lockfile'],
} as const satisfies Record<PackageManager, ReadonlyArray<string>>;
const PNPM_LOCK_FILE_NAME = 'pnpm-lock.yaml';

export function installPackages(root: string): void {
  const program = packageManagerOf(root);
  runCommand(root, program, installParameters[program]);
}

export function runPackageScript(root: string, script: string): void {
  runCommand(root, packageManagerOf(root), ['run', script]);
}

export function scriptProblems(root: string, script: string): ReadonlyArray<string> {
  const { status, stdout } = spawnSync(packageManagerOf(root), ['run', '--silent', script], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (status === 0) {
    return [];
  }
  const lines = stdout.split('\n').filter((line) => line.trim().length > 0);
  return lines.length === 0 ? [`${script} failed`] : lines;
}

export function writeLockFile(root: string): void {
  const program = packageManagerOf(root);
  runCommand(root, program, lockParameters[program]);
}

function packageManagerOf(root: string): PackageManager {
  return existsSync(join(root, PNPM_LOCK_FILE_NAME)) ? 'pnpm' : 'npm';
}

type PackageManager = keyof typeof installParameters;
