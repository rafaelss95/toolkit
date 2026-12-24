import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { reportProblems } from '#source/checks/report';
import { configurationAt } from '#source/configuration';
import { downloadedFile } from '#source/downloads';
import { WrongDownloadError } from '#source/errors/wrong-download-error';
import { maskCommand } from '#source/masked-texts';
import { isCommandSuccessful } from '#source/shell';

const GIT_CRYPT_ADDRESS =
  'https://github.com/AGWA/git-crypt/releases/download/0.8.0/git-crypt-0.8.0-linux-x86_64';
const GIT_CRYPT_DIGEST = '522683f89693ad2da1f3fa7e1076f5e8934619a55ff2e1246866eeb2ad587b0c';
const PROGRAM_FOLDER = join(homedir(), '.local', 'bin');
const PROGRAM_NAME = 'git-crypt';
const ROOT = process.cwd();
const { GIT_CRYPT_KEY } = process.env;

async function gitCryptProgram(): Promise<string> {
  if (isCommandSuccessful({ parameters: ['--version'], program: PROGRAM_NAME, root: ROOT })) {
    return PROGRAM_NAME;
  }
  const program = await downloadedFile(new URL(GIT_CRYPT_ADDRESS));
  if (createHash('sha256').update(program).digest('hex') !== GIT_CRYPT_DIGEST) {
    throw new WrongDownloadError(PROGRAM_NAME);
  }
  const path = join(PROGRAM_FOLDER, PROGRAM_NAME);
  mkdirSync(PROGRAM_FOLDER, { recursive: true });
  writeFileSync(path, program, { mode: 0o755 });
  return path;
}

async function unlock(key: string): Promise<void> {
  const program = await gitCryptProgram();
  const folder = mkdtempSync(join(tmpdir(), 'git-crypt-'));
  try {
    const keyPath = join(folder, 'key');
    writeFileSync(keyPath, Buffer.from(key, 'base64'));
    execFileSync(program, ['unlock', keyPath], { cwd: ROOT, stdio: 'inherit' });
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
  for (const text of configurationAt(ROOT).maskedTexts) {
    process.stdout.write(maskCommand(text));
  }
}

if (GIT_CRYPT_KEY == null || GIT_CRYPT_KEY.length === 0) {
  process.exitCode = reportProblems([
    'toolkit unlock needs GIT_CRYPT_KEY, the git-crypt key in base64',
  ]);
} else {
  await unlock(GIT_CRYPT_KEY);
}
