import { existsSync, readFileSync } from 'node:fs';
import type { BuiltFile } from '#source/checks/built-file-rules';
import { unshownAssetProblems } from '#source/checks/built-asset-rules';
import { lockedBuiltFileProblems } from '#source/checks/built-file-rules';
import { builtSizeProblems } from '#source/checks/built-size-rules';
import { isCssFile, isHtmlFile, isScriptFile, relativePath } from '#source/checks/file-kinds';
import { listFiles, listFolderFiles } from '#source/checks/files';
import { hiddenSiteProblems } from '#source/checks/hidden-site-rules';
import { inlineScriptProblems } from '#source/checks/inline-script-rules';
import { reportProblems } from '#source/checks/report';
import { configuration } from '#source/configuration';

const BUILD_FOLDER = 'dist';

if (existsSync(BUILD_FOLDER)) {
  const builtTexts: string[] = [];
  const files: BuiltFile[] = [];
  const { builtSizeLimits, isHiddenFromSearch } = configuration();
  const problems: string[] = [];
  for (const filePath of listFolderFiles(BUILD_FOLDER)) {
    files.push({ path: relativePath(BUILD_FOLDER, filePath), read: () => readFileSync(filePath) });
    if (!isCssFile(filePath) && !isHtmlFile(filePath) && !isScriptFile(filePath)) {
      continue;
    }
    const text = readFileSync(filePath, 'utf8');
    builtTexts.push(text);
    if (isHtmlFile(filePath)) {
      problems.push(...inlineScriptProblems(filePath, text));
    }
  }
  process.exitCode = reportProblems(
    [
      problems,
      builtSizeProblems(files, builtSizeLimits),
      isHiddenFromSearch ? hiddenSiteProblems(files) : [],
      lockedBuiltFileProblems(files),
      unshownAssetProblems(listFiles('.'), builtTexts, (assetPath) => readFileSync(assetPath)),
    ].flat(),
  );
} else {
  process.exitCode = reportProblems(['run npm run build before checking the built images']);
}
