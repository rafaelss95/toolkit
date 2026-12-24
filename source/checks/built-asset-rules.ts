import { extname } from 'node:path';
import { isImageFile } from '#source/checks/file-kinds';

const ASSET_FOLDER = 'src/assets/';
const REGULAR_EXPRESSION_CHARACTERS = /[$()*+.?[\\\]^{|}]/gu;

export function isBuiltImageAsset(filePath: string): boolean {
  return filePath.startsWith(ASSET_FOLDER) && isImageFile(filePath);
}

export function unshownAssetProblems(
  assetPaths: ReadonlyArray<string>,
  builtTexts: ReadonlyArray<string>,
  readBase64: (assetPath: string) => string,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const assetPath of assetPaths) {
    if (!isBuiltImageAsset(assetPath)) {
      continue;
    }
    const builtNamePattern = builtFilePattern(assetPath);
    if (builtTexts.some((text) => builtNamePattern.test(text))) {
      continue;
    }
    const embeddedAddress = `;base64,${readBase64(assetPath)}`;
    if (builtTexts.some((text) => text.includes(embeddedAddress))) {
      continue;
    }
    problems.push(`${assetPath} is imported but no built page shows it`);
  }
  return problems;
}

function builtFilePattern(assetPath: string): RegExp {
  const fileName = assetPath.slice(assetPath.lastIndexOf('/') + 1);
  const baseName = fileName.slice(0, -extname(fileName).length);
  const escaped = baseName.replaceAll(REGULAR_EXPRESSION_CHARACTERS, String.raw`\$&`);
  return new RegExp(`/_astro/${escaped}\\.[\\w-]+\\.\\w+`, 'u');
}
