import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const skippedDirectoryNames = new Set<string>([
  '.astro',
  '.git',
  '.wrangler',
  'coverage',
  'dist',
  'node_modules',
  'out',
  'playwright-report',
  'test-results',
]);

export function listFiles(root: string): ReadonlyArray<string> {
  return (gitFilePaths(root) ?? collectFilePaths(root, skippedDirectoryNames)).toSorted();
}

export function listFolderFiles(folder: string): ReadonlyArray<string> {
  return collectFilePaths(folder, new Set()).toSorted();
}

export function readSourceTexts(root: string): ReadonlyArray<SourceText> {
  return listFiles(root).map((filePath) => ({ filePath, text: readFileSync(filePath, 'utf8') }));
}

function gitFilePaths(root: string): ReadonlyArray<string> | null {
  try {
    const output = execFileSync(
      'git',
      ['ls-files', '--cached', '--exclude-standard', '--others', '-z'],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    const filePaths: string[] = [];
    for (const path of output.split('\0')) {
      const filePath = join(root, path);
      if (path.length === 0 || !existsSync(filePath) || !statSync(filePath).isFile()) {
        continue;
      }
      filePaths.push(filePath);
    }
    return filePaths;
  } catch {
    return null;
  }
}

function collectFilePaths(
  directory: string,
  skippedNames: ReadonlySet<string>,
): ReadonlyArray<string> {
  const filePaths: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory() && !skippedNames.has(entry.name)) {
      filePaths.push(...collectFilePaths(entryPath, skippedNames));
      continue;
    }
    if (entry.isFile()) {
      filePaths.push(entryPath);
    }
  }
  return filePaths;
}

export type SourceText = { filePath: string; text: string };
