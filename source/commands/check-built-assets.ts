import { existsSync, readFileSync } from 'node:fs';
import { isBuiltImageAsset, unshownAssetProblems } from '#source/checks/built-asset-rules';
import { isCssFile, isHtmlFile, isScriptFile } from '#source/checks/file-kinds';
import { listFiles, listFolderFiles } from '#source/checks/files';
import { inlineScriptProblems } from '#source/checks/inline-script-rules';
import { reportProblems } from '#source/checks/report';

const BUILD_FOLDER = 'dist';

if (existsSync(BUILD_FOLDER)) {
  const assetPaths = listFiles('.').filter((filePath) => isBuiltImageAsset(filePath));
  const builtTexts: string[] = [];
  const problems: string[] = [];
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
      unshownAssetProblems(assetPaths, builtTexts, (assetPath) =>
        readFileSync(assetPath, 'base64'),
      ),
    ].flat(),
  );
} else {
  process.exitCode = reportProblems(['run npm run build before checking the built images']);
}
