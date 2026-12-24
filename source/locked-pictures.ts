import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { GitCryptKey } from '#source/git-crypt';
import { WrongKeyError } from '#source/errors/wrong-key-error';
import { decryptedFile, encryptedFile } from '#source/git-crypt';

const ARCHIVE_PATH = 'node_modules/.cache/toolkit/pictures';
const BUILD_FOLDER = 'node_modules/.astro';
const pictureFolders = ['assets', 'fonts'] as const;

export function lockPictures(root: string, key: GitCryptKey): boolean {
  const folder = join(root, BUILD_FOLDER);
  const names = pictureFolders.filter((name) => existsSync(join(folder, name)));
  if (names.length === 0) {
    return false;
  }
  const archive = execFileSync('tar', ['--create', '--directory', folder, ...names], {
    maxBuffer: Number.POSITIVE_INFINITY,
  });
  const archivePath = join(root, ARCHIVE_PATH);
  mkdirSync(dirname(archivePath), { recursive: true });
  writeFileSync(archivePath, encryptedFile(archive, key));
  return true;
}

export function openPictures(root: string, key: GitCryptKey): boolean {
  const archive = openedArchive(join(root, ARCHIVE_PATH), key);
  if (archive == null) {
    return false;
  }
  const folder = join(root, BUILD_FOLDER);
  mkdirSync(folder, { recursive: true });
  execFileSync('tar', ['--extract', '--directory', folder], { input: archive });
  return true;
}

function openedArchive(path: string, key: GitCryptKey): Buffer | null {
  if (!existsSync(path)) {
    return null;
  }
  try {
    return decryptedFile(readFileSync(path), key);
  } catch (error) {
    if (error instanceof WrongKeyError) {
      return null;
    }
    throw error;
  }
}
