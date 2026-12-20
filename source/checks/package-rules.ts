import { isPackageJsonFile } from '#source/checks/file-kinds';
import { isRecord, jsonRecord } from '#source/json-values';

const dependencyFields = ['dependencies', 'devDependencies', 'optionalDependencies'] as const;
const EXACT_VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u;
const PINNED_REPOSITORY_PATTERN = /^github:[\w.-]+\/[\w.-]+#[\da-f]{40}$/u;

export function packageProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isPackageJsonFile(filePath)) {
    return [];
  }
  const manifest = jsonRecord(text);
  if (manifest == null) {
    return [`${filePath} is not valid JSON`];
  }
  const problems: string[] = [];
  for (const field of dependencyFields) {
    const dependencies = manifest[field];
    if (!isRecord(dependencies)) {
      continue;
    }
    for (const [name, version] of Object.entries(dependencies)) {
      if (typeof version === 'string' && isPinned(version)) {
        continue;
      }
      problems.push(`${filePath} must pin ${name} to an exact version`);
    }
  }
  return problems;
}

function isPinned(version: string): boolean {
  return EXACT_VERSION_PATTERN.test(version) || PINNED_REPOSITORY_PATTERN.test(version);
}
