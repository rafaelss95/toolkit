import type { SourceText } from '#source/checks/files';
import { isCssFile, isMarkdownFile, relativePath } from '#source/checks/file-kinds';
import { isRecord, jsonRecord } from '#source/json-values';

const dependencyFields = ['dependencies', 'devDependencies'] as const;
const lockFileNames = [
  'bun.lock',
  'npm-shrinkwrap.json',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
] as const;
const MAXIMUM_FILE_LINE_COUNT = 1000;
const PACKAGE_FILE_NAME = 'package.json';

export function repositoryProblems(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const rootTexts = new Map<string, string>();
  for (const { filePath, text } of sourceTexts) {
    rootTexts.set(relativePath(root, filePath), text);
    const lineCount = text.split('\n').length - 1;
    if (
      (!isCssFile(filePath) && !isMarkdownFile(filePath)) ||
      lineCount <= MAXIMUM_FILE_LINE_COUNT
    ) {
      continue;
    }
    problems.push(
      `${filePath} has ${String(lineCount)} lines, split it into files of at most ${String(MAXIMUM_FILE_LINE_COUNT)}`,
    );
  }
  if (
    hasDependencies(rootTexts.get(PACKAGE_FILE_NAME)) &&
    !lockFileNames.some((name) => rootTexts.has(name))
  ) {
    problems.push(`${root}/${PACKAGE_FILE_NAME} has dependencies and no lockfile, commit it`);
  }
  return problems;
}

function hasDependencies(text: string | undefined): boolean {
  const manifest = text == null ? null : jsonRecord(text);
  return (
    manifest != null &&
    dependencyFields.some((field) => {
      const dependencies = manifest[field];
      return isRecord(dependencies) && Object.keys(dependencies).length > 0;
    })
  );
}
