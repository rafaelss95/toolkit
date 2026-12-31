import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GitCryptKey } from '#source/git-crypt';
import { numberFrom } from '#helpers/parsed-number.js';
import { decryptedFile, isEncryptedFile } from '#source/git-crypt';

const ATTRIBUTE_PART_COUNT = 3;
const ENCRYPTED_FILTER = 'git-crypt';
const NEW_LINE = 10;

export function encryptedPathsIn(root: string, paths: ReadonlyArray<string>): ReadonlySet<string> {
  return isRepository(root) ? new Set(encryptedAmong(root, paths)) : new Set();
}

export function lockedPaths(root: string): ReadonlyArray<string> {
  return encryptedPaths(root).filter((path) => {
    const fullPath = join(root, path);
    return existsSync(fullPath) && isEncryptedFile(readFileSync(fullPath));
  });
}

export function openFiles(root: string, key: GitCryptKey): ReadonlyArray<string> {
  const opened: string[] = [];
  for (const path of lockedPaths(root)) {
    const fullPath = join(root, path);
    writeFileSync(fullPath, decryptedFile(readFileSync(fullPath), key));
    opened.push(path);
  }
  return opened;
}

export function plainCommittedPaths(root: string): ReadonlyArray<string> {
  const paths = encryptedPaths(root);
  const output = execFileSync('git', ['cat-file', '--batch'], {
    cwd: root,
    input: paths.map((path) => `:${path}\n`).join(''),
    maxBuffer: 1_073_741_824,
  });
  const plainPaths: string[] = [];
  let offset = 0;
  for (const path of paths) {
    const headerEnd = output.indexOf(NEW_LINE, offset);
    const size = output.subarray(offset, headerEnd).toString('utf8').split(' ').at(-1);
    const contentEnd = headerEnd + 1 + numberFrom(size);
    offset = contentEnd + 1;
    if (isEncryptedFile(output.subarray(headerEnd + 1, contentEnd))) {
      continue;
    }
    plainPaths.push(path);
  }
  return plainPaths;
}

function encryptedPaths(root: string): ReadonlyArray<string> {
  return encryptedAmong(root, committedPaths(root));
}

function committedPaths(root: string): ReadonlyArray<string> {
  return execFileSync('git', ['ls-files', '-z'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1_073_741_824,
  })
    .split('\0')
    .filter((path) => path.length > 0);
}

function encryptedAmong(root: string, paths: ReadonlyArray<string>): ReadonlyArray<string> {
  const parts = execFileSync('git', ['check-attr', '-z', '--stdin', 'filter'], {
    cwd: root,
    encoding: 'utf8',
    input: paths.join('\0'),
    maxBuffer: 1_073_741_824,
  }).split('\0');
  const encrypted: string[] = [];
  for (let index = 0; index + ATTRIBUTE_PART_COUNT <= parts.length; index += ATTRIBUTE_PART_COUNT) {
    const [path = '', , value] = parts.slice(index, index + ATTRIBUTE_PART_COUNT);
    if (value !== ENCRYPTED_FILTER) {
      continue;
    }
    encrypted.push(path);
  }
  return encrypted;
}

function isRepository(root: string): boolean {
  const { status } = spawnSync('git', ['rev-parse', '--git-dir'], { cwd: root, stdio: 'ignore' });
  return status === 0;
}
