import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GeneratedSettings } from '#source/configuration';
import type { FileIdentity } from '#source/file-identities';
import { relativePath } from '#source/checks/file-kinds';
import { listFiles } from '#source/checks/files';
import { configurationAt } from '#source/configuration';
import { usedCopyText } from '#source/copy-usage';
import { baseFileIdentities, currentFileIdentities, gitText } from '#source/file-identities';
import { importedFiles } from '#source/import-graph';

const STATUS_PREFIX_LENGTH = 3;
const TEST_FILE_PATTERN = /\.(?:spec|test)\.ts$/u;
const TEXT_INPUT_PATTERN = /\.(?:astro|css|ts)$/u;

export function baseFingerprint(root: string, output: GeneratedSettings, baseRef: string): string {
  const baseFiles = baseFileIdentities(root, baseRef);
  const { copyFile } = configurationAt(root);
  return fingerprintOf({
    copyText: gitText(root, ['show', `${baseRef}:${copyFile}`]),
    extraPaths: [...baseFiles.keys()],
    identitiesOf: () => baseFiles,
    output,
    root,
  });
}

export function changedGeneratedFiles(
  root: string,
  outputs: ReadonlyArray<GeneratedSettings>,
): ReadonlyArray<string> {
  const files = outputs.flatMap((output) => output.files);
  if (files.length === 0) {
    return [];
  }
  const status =
    gitText(root, ['status', '--porcelain', '--untracked-files=all', '--', ...files]) ?? '';
  return status
    .split('\n')
    .flatMap((line) => (line.length === 0 ? [] : [line.slice(STATUS_PREFIX_LENGTH)]));
}

export function currentFingerprint(root: string, output: GeneratedSettings): string {
  const copyPath = join(root, configurationAt(root).copyFile);
  return fingerprintOf({
    copyText: existsSync(copyPath) ? readFileSync(copyPath, 'utf8') : null,
    extraPaths: [],
    identitiesOf: (paths) => currentFileIdentities(root, paths),
    output,
    root,
  });
}

export function fingerprint(files: ReadonlyArray<FileIdentity>): string {
  const hash = createHash('sha256');
  for (const { identity, path } of files.toSorted((one, other) =>
    one.path.localeCompare(other.path),
  )) {
    hash.update(path).update('\0').update(identity).update('\0');
  }
  return hash.digest('hex');
}

export function inputPaths(
  { ignoredInputs, inputs }: GeneratedSettings,
  paths: ReadonlyArray<string>,
  importedPaths: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const imported = new Set(importedPaths);
  return paths.filter(
    (path) =>
      !TEST_FILE_PATTERN.test(path) &&
      !startsWithAny(path, ignoredInputs) &&
      (imported.has(path) || startsWithAny(path, inputs)),
  );
}

export function scriptsOfFile(
  file: string,
  outputs: ReadonlyArray<GeneratedSettings>,
): ReadonlyArray<string> {
  return outputs.flatMap(({ files, script }) => (startsWithAny(file, files) ? [script] : []));
}

function fingerprintOf({
  copyText,
  extraPaths,
  identitiesOf,
  output,
  root,
}: FingerprintSource): string {
  const { copyFile } = configurationAt(root);
  const importedPaths = importedFiles(root, output.entries);
  const currentPaths = listFiles(root).map((path) => relativePath(root, path));
  const paths = [...new Set([currentPaths, extraPaths].flat())];
  const readPaths = new Set(
    [
      inputPaths(output, paths, importedPaths),
      paths.filter((path) => startsWithAny(path, output.files)),
    ].flat(),
  );
  const identities = identitiesOf([...readPaths]);
  return fingerprint(
    Array.from(readPaths, (path) => ({
      identity:
        path === copyFile && copyText != null
          ? usedCopyIdentity(root, importedPaths, copyText)
          : (identities.get(path) ?? ''),
      path,
    })),
  );
}

function startsWithAny(path: string, prefixes: ReadonlyArray<string>): boolean {
  return prefixes.some((prefix) => path.startsWith(prefix));
}

function usedCopyIdentity(
  root: string,
  importedPaths: ReadonlyArray<string>,
  copyText: string,
): string {
  const { copyFile, copyObjects } = configurationAt(root);
  const consumerTexts: string[] = [];
  for (const path of importedPaths) {
    if (path === copyFile || !TEXT_INPUT_PATTERN.test(path)) {
      continue;
    }
    consumerTexts.push(readFileSync(join(root, path), 'utf8'));
  }
  return createHash('sha256')
    .update(usedCopyText(copyText, consumerTexts.join('\n'), copyObjects))
    .digest('hex');
}

type FingerprintSource = {
  copyText: string | null;
  extraPaths: ReadonlyArray<string>;
  identitiesOf: (paths: ReadonlyArray<string>) => ReadonlyMap<string, string>;
  output: GeneratedSettings;
  root: string;
};
