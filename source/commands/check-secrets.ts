import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { reportProblems } from '#source/checks/report';
import { DownloadError } from '#source/errors/download-error';

const GITLEAKS_VERSION = '8.30.1';
const ARCHIVE_NAME = `gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz`;
const CHECKSUMS_NAME = `gitleaks_${GITLEAKS_VERSION}_checksums.txt`;
const RELEASE_ADDRESS = `https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}`;

async function download(name: string): Promise<Buffer> {
  const response = await fetch(`${RELEASE_ADDRESS}/${name}`);
  if (!response.ok) {
    throw new DownloadError(name, response.status);
  }
  return Buffer.from(await response.arrayBuffer());
}

function run(program: string, parameters: ReadonlyArray<string>, folder: string): number {
  const result = spawnSync(program, parameters, { cwd: folder, stdio: 'inherit' });
  return result.status ?? 1;
}

function scan(archive: Buffer): number {
  const folder = mkdtempSync(join(tmpdir(), 'gitleaks-'));
  writeFileSync(join(folder, ARCHIVE_NAME), archive);
  const extractExitCode = run(
    'tar',
    ['--extract', '--file', ARCHIVE_NAME, '--gzip', 'gitleaks'],
    folder,
  );
  return extractExitCode === 0
    ? run(join(folder, 'gitleaks'), ['git', '--no-banner', '--redact', '--verbose'], process.cwd())
    : extractExitCode;
}

const checksums = await download(CHECKSUMS_NAME);
const archive = await download(ARCHIVE_NAME);
const DIGEST = createHash('sha256').update(archive).digest('hex');
process.exitCode = checksums.toString('utf8').split('\n').includes(`${DIGEST}  ${ARCHIVE_NAME}`)
  ? scan(archive)
  : reportProblems([`${ARCHIVE_NAME} does not match the checksums of its release`]);
