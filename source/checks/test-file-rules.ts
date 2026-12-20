import { isBrowserTestFile, relativePath } from '#source/checks/file-kinds';

const browserRunnerPattern = /^import \{[^}]*\btest\b[^}]*\} from '@playwright\/test'/mu;
const unitRunnerPattern = /^import \{[^}]*\btest\b[^}]*\} from 'vitest'/mu;
const unitTestFilePattern = /\.test\.[jt]sx?$/u;
const unitTestPattern = /^tests\/(?<modulePath>.+)\.test\.(?<extension>tsx?)$/u;

export function testFileProblems(
  root: string,
  filePaths: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const paths = new Set(filePaths.map((filePath) => relativePath(root, filePath)));
  const problems: string[] = [];
  for (const path of paths) {
    const { extension = 'ts', modulePath = null } = unitTestPattern.exec(path)?.groups ?? {};
    if (
      modulePath == null ||
      paths.has(`source/${modulePath}.ts`) ||
      paths.has(`source/${modulePath}.tsx`) ||
      paths.has(`${modulePath}.js`)
    ) {
      continue;
    }
    problems.push(
      `${path} must be named after the module it tests, source/${modulePath}.${extension}`,
    );
  }
  return problems;
}

export function testRunnerProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (isBrowserTestFile(filePath) && unitRunnerPattern.test(text)) {
    return [`${filePath} runs in Vitest, end its name in .test.ts`];
  }
  if (unitTestFilePattern.test(filePath) && browserRunnerPattern.test(text)) {
    return [`${filePath} runs in Playwright, end its name in .spec.ts`];
  }
  return [];
}
