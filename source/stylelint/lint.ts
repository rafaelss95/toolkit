import type { LinterResult } from 'stylelint';
import stylelint from 'stylelint';
import { isAstroFile, isCssFile, relativePath } from '#source/checks/file-kinds';
import { listFiles } from '#source/checks/files';
import { configurationAt } from '#source/configuration';
import { stylelintConfiguration } from '#source/stylelint/configuration';

export function lintStyleFiles(root: string): Promise<LinterResult> {
  return stylelint.lint({
    allowEmptyInput: true,
    config: stylelintConfiguration(root),
    configBasedir: root,
    cwd: root,
    files: [...styleFilePaths(root)],
    formatter: 'string',
  });
}

export function styleFilePaths(root: string): ReadonlyArray<string> {
  const { styleFolders } = configurationAt(root);
  return listFiles(root).filter(
    (filePath) =>
      (isAstroFile(filePath) || isCssFile(filePath)) &&
      styleFolders.some((folder) => relativePath(root, filePath).startsWith(`${folder}/`)),
  );
}

export function styleFolderProblems(root: string): ReadonlyArray<string> {
  const hasStyles = listFiles(root).some(
    (filePath) => isCssFile(filePath) || isAstroFile(filePath),
  );
  return hasStyles && styleFilePaths(root).length === 0
    ? ['no style sheet is in the folders of styleFolders, name theirs in toolkit.config.json']
    : [];
}

export function styleReportExitCode({ errored, report }: LinterResult): number {
  process.stdout.write(report);
  return errored ? 1 : 0;
}
