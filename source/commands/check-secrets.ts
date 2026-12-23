import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { reportProblems } from '#source/checks/report';
import { DownloadError } from '#source/errors/download-error';

const gitleaksVersion = '8.30.1';
const archiveName = `gitleaks_${gitleaksVersion}_linux_x64.tar.gz`;
const checksumsName = `gitleaks_${gitleaksVersion}_checksums.txt`;
const releaseAddress = `https://github.com/gitleaks/gitleaks/releases/download/v${gitleaksVersion}`;

async function download(name: string): Promise<Buffer> {
  const response = await fetch(`${releaseAddress}/${name}`);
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
  writeFileSync(join(folder, archiveName), archive);
  const extractExitCode = run(
    'tar',
    ['--extract', '--file', archiveName, '--gzip', 'gitleaks'],
    folder,
  );
  return extractExitCode === 0
    ? run(join(folder, 'gitleaks'), ['git', '--no-banner', '--redact', '--verbose'], process.cwd())
    : extractExitCode;
}

const checksums = await download(checksumsName);
const archive = await download(archiveName);
const digest = createHash('sha256').update(archive).digest('hex');
process.exitCode = checksums.toString('utf8').split('\n').includes(`${digest}  ${archiveName}`)
  ? scan(archive)
  : reportProblems([`${archiveName} does not match the checksums of its release`]);
