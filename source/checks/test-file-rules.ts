import { relativePath } from '#source/checks/file-kinds';

const unitTestPattern = /^tests\/(?<modulePath>.+)\.test\.ts$/u;

export function testFileProblems(
  root: string,
  filePaths: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const paths = new Set(filePaths.map((filePath) => relativePath(root, filePath)));
  const problems: string[] = [];
  for (const path of paths) {
    const modulePath = unitTestPattern.exec(path)?.groups?.modulePath;
    if (
      modulePath == null ||
      paths.has(`source/${modulePath}.ts`) ||
      paths.has(`${modulePath}.js`)
    ) {
      continue;
    }
    problems.push(`${path} must be named after the module it tests, source/${modulePath}.ts`);
  }
  return problems;
}
