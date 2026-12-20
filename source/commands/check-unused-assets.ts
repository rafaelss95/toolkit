import { readFileSync } from 'node:fs';
import type { SourceText } from '#source/checks/files';
import { assetUsageProblems, isAssetUsageSource } from '#source/checks/asset-usage-rules';
import { listFiles } from '#source/checks/files';
import { reportProblems } from '#source/checks/report';

const filePaths = listFiles('.');
const sourceTexts: SourceText[] = [];
for (const filePath of filePaths) {
  if (!isAssetUsageSource(filePath)) {
    continue;
  }
  sourceTexts.push({ filePath, text: readFileSync(filePath, 'utf8') });
}
process.exitCode = reportProblems(assetUsageProblems(filePaths, sourceTexts));
