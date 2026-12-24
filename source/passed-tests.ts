import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { relativePath } from '#source/checks/file-kinds';
import { listFiles } from '#source/checks/files';
import { currentFileIdentities } from '#source/file-identities';
import { jsonRecord, listAt, textAt } from '#source/json-values';

const PASSED_FILE = 'node_modules/.cache/toolkit/passed-tests.json';

export function contentIdentity(root: string): string {
  const paths = listFiles(root).map((filePath) => relativePath(root, filePath));
  const hash = createHash('sha256');
  for (const [path, identity] of currentFileIdentities(root, paths)) {
    hash.update(`${path}\0${identity}\n`);
  }
  return hash.digest('hex');
}

export function passedTestFiles(root: string, identity: string): ReadonlySet<string> {
  const path = join(root, PASSED_FILE);
  const saved = existsSync(path) ? jsonRecord(readFileSync(path, 'utf8')) : null;
  if (textAt(saved, ['identity']) !== identity) {
    return new Set();
  }
  return new Set(listAt(saved, ['files']).map(String));
}

export function savePassedTestFiles(
  root: string,
  identity: string,
  files: ReadonlyArray<string>,
): void {
  const path = join(root, PASSED_FILE);
  const everyFile = new Set(passedTestFiles(root, identity));
  for (const file of files) {
    everyFile.add(file);
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify({ files: [...everyFile].toSorted(), identity })}\n`);
}
