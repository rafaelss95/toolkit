import type { SourceText } from '#source/checks/files';
import type { JsonRecord } from '#source/json-values';
import { isCssFile, isMarkdownFile, relativePath } from '#source/checks/file-kinds';
import { isRecord, jsonRecord } from '#source/json-values';

const dependencyFields = ['dependencies', 'devDependencies'] as const;
const HOOK_SCRIPT_PATTERN = /\b(?:husky|toolkit hooks)\b/u;
const lockFileNames = [
  'bun.lock',
  'npm-shrinkwrap.json',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
] as const;
const MAXIMUM_FILE_LINE_COUNT = 1000;
const PACKAGE_FILE_NAME = 'package.json';
const TOOLKIT_NAME = '@rafaelss95/toolkit';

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
  return [problems, manifestProblems(root, rootTexts)].flat();
}

function dependencyNames(manifest: JsonRecord): ReadonlyArray<string> {
  return dependencyFields.flatMap((field) => {
    const dependencies = manifest[field];
    return isRecord(dependencies) ? Object.keys(dependencies) : [];
  });
}

function manifestProblems(
  root: string,
  rootTexts: ReadonlyMap<string, string>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const manifest = jsonRecord(rootTexts.get(PACKAGE_FILE_NAME) ?? '{}');
  const dependencies = manifest == null ? [] : dependencyNames(manifest);
  if (dependencies.length > 0 && !lockFileNames.some((name) => rootTexts.has(name))) {
    problems.push(`${root}/${PACKAGE_FILE_NAME} has dependencies and no lockfile, commit it`);
  }
  if (dependencies.includes(TOOLKIT_NAME) && !HOOK_SCRIPT_PATTERN.test(prepareScript(manifest))) {
    problems.push(
      `${root}/${PACKAGE_FILE_NAME} installs no commit hook, so a commit that fails the check reaches CI, add the script "prepare": "toolkit hooks"`,
    );
  }
  return problems;
}

function prepareScript(manifest: JsonRecord | null): string {
  const scripts = manifest?.scripts;
  return isRecord(scripts) && typeof scripts.prepare === 'string' ? scripts.prepare : '';
}
