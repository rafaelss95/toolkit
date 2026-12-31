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
const CLIENT_FOLDER = 'client';

function builtFiles(folder: string): ReadonlyArray<BuiltFile> {
  return listFolderFiles(folder).map((filePath) => ({
    path: relativePath(folder, filePath),
    read: () => readFileSync(filePath),
  }));
}

function siteFolder(): string {
  const pages = listFolderFiles(BUILD_FOLDER).filter((filePath) => isHtmlFile(filePath));
  const isClientSite =
    existsSync(`${BUILD_FOLDER}/${CLIENT_FOLDER}`) &&
    pages.every((filePath) => relativePath(BUILD_FOLDER, filePath).startsWith(`${CLIENT_FOLDER}/`));
  return isClientSite && !existsSync(`${BUILD_FOLDER}/robots.txt`)
    ? `${BUILD_FOLDER}/${CLIENT_FOLDER}`
    : BUILD_FOLDER;
}

if (existsSync(BUILD_FOLDER)) {
  const builtTexts: string[] = [];
  const { builtSizeLimits, isHiddenFromSearch } = configuration();
  const problems: string[] = [];
  const siteFiles = builtFiles(siteFolder());
  for (const filePath of listFolderFiles(BUILD_FOLDER)) {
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
      builtSizeProblems(siteFiles, builtSizeLimits),
      isHiddenFromSearch ? hiddenSiteProblems(siteFiles) : [],
      lockedBuiltFileProblems(builtFiles(BUILD_FOLDER)),
      unshownAssetProblems(listFiles('.'), builtTexts, (assetPath) => readFileSync(assetPath)),
    ].flat(),
  );
} else {
  process.exitCode = reportProblems(['run npm run build before checking the built images']);
}
