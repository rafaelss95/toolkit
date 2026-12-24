import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ARCHIVE_NAME = 'files.tar';
const largeFolders = [
  'usr/lib/google-cloud-sdk',
  'usr/local',
  'usr/share/dotnet',
  'usr/share/miniconda',
  'usr/share/swift',
  'usr/src',
] as const;
const MARK_NAME = 'start';
const systemFolders = ['etc', 'usr', 'var/cache/fontconfig', 'var/lib/dpkg'] as const;

export function hasMachineFiles(folder: string): boolean {
  return existsSync(join(folder, ARCHIVE_NAME));
}

export function openMachineFiles({ folder, root }: MachineFolders): void {
  execFileSync(
    'sudo',
    ['tar', '--extract', '--file', join(folder, ARCHIVE_NAME), '--directory', root],
    { stdio: 'inherit' },
  );
}

export function recordMachineFiles({ folder, root }: MachineFolders, install: () => void): void {
  const markPath = join(folder, MARK_NAME);
  mkdirSync(folder, { recursive: true });
  writeFileSync(markPath, '');
  install();
  const folders = systemFolders.filter((name) => existsSync(join(root, name)));
  const skipOptions = largeFolders.flatMap((name) => ['-path', name, '-prune', '-o']);
  const changeOptions = ['-cnewer', markPath, '-print0'];
  const changedPaths = execFileSync(
    'sudo',
    [['find'], folders, skipOptions, changeOptions].flat(),
    { cwd: root, maxBuffer: Number.POSITIVE_INFINITY },
  );
  const listArguments = ['--no-recursion', '--null', '--files-from', '-'];
  execFileSync(
    'sudo',
    ['tar', '--create', '--file', join(folder, ARCHIVE_NAME), ...listArguments],
    { cwd: root, input: changedPaths, stdio: ['pipe', 'inherit', 'inherit'] },
  );
}

type MachineFolders = { folder: string; root: string };
