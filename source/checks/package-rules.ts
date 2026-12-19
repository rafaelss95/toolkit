import { isPackageJsonFile } from '#source/checks/file-kinds';

const dependencyFields = ['dependencies', 'devDependencies', 'optionalDependencies'] as const;
const exactVersionPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u;
const pinnedRepositoryPattern = /^github:[\w.-]+\/[\w.-]+#[\da-f]{40}$/u;

export function packageProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isPackageJsonFile(filePath)) {
    return [];
  }
  const manifest = parsedRecord(text);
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
  return exactVersionPattern.test(version) || pinnedRepositoryPattern.test(version);
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value != null && !Array.isArray(value);
}

function parsedRecord(text: string): JsonRecord | null {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

type JsonRecord = Record<string, unknown>;
