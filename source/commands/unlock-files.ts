import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { reportProblems } from '#source/checks/report';
import { configurationAt } from '#source/configuration';
import { maskCommand } from '#source/masked-texts';

const root = process.cwd();
const { GIT_CRYPT_KEY } = process.env;

function hasGitCrypt(): boolean {
  try {
    execFileSync('git-crypt', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function installGitCrypt(): void {
  try {
    execFileSync('sudo', ['apt-get', 'install', '--yes', 'git-crypt'], { stdio: 'inherit' });
  } catch {
    execFileSync('sudo', ['apt-get', 'update'], { stdio: 'inherit' });
    execFileSync('sudo', ['apt-get', 'install', '--yes', 'git-crypt'], { stdio: 'inherit' });
  }
}

function unlock(key: string): void {
  if (!hasGitCrypt()) {
    installGitCrypt();
  }
  const folder = mkdtempSync(join(tmpdir(), 'git-crypt-'));
  try {
    const keyPath = join(folder, 'key');
    writeFileSync(keyPath, Buffer.from(key, 'base64'));
    execFileSync('git-crypt', ['unlock', keyPath], { cwd: root, stdio: 'inherit' });
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
  for (const text of configurationAt(root).maskedTexts) {
    process.stdout.write(maskCommand(text));
  }
}

if (GIT_CRYPT_KEY == null || GIT_CRYPT_KEY.length === 0) {
  process.exitCode = reportProblems([
    'toolkit unlock needs GIT_CRYPT_KEY, the git-crypt key in base64',
  ]);
} else {
  unlock(GIT_CRYPT_KEY);
}
