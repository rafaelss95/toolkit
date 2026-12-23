import { normalizedPath } from '#source/checks/file-kinds';

const exemptPathEndings = [
  'source/checks/file-extension-rules.ts',
  'source/checks/file-kinds.ts',
] as const;
const extensionTestPattern = /\.endsWith\s*\(\s*["'`]\.[^"'`]+["'`]\s*\)/gu;
const scopedPathPattern = /(?:^|\/)(?:scripts|source\/checks)\//u;

export function fileExtensionProblems(filePath: string, text: string): ReadonlyArray<string> {
  const path = normalizedPath(filePath);
  if (!scopedPathPattern.test(path) || exemptPathEndings.some((ending) => path.endsWith(ending))) {
    return [];
  }
  const problems: string[] = [];
  for (const [snippet] of text.matchAll(extensionTestPattern)) {
    problems.push(
      `${filePath} uses a raw extension test ${snippet}, use a helper from file-kinds.ts`,
    );
  }
  return problems;
}
