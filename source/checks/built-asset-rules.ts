import { extname } from 'node:path';
import { isImageFile } from '#source/checks/file-kinds';

const ASSET_FOLDER = 'src/assets/';
const encodedParts = [
  [/>\s+</gu, '><'],
  [/"/gu, "'"],
  [/%/gu, '%25'],
  [/#/gu, '%23'],
  [/</gu, '%3c'],
  [/>/gu, '%3e'],
  [/\s+/gu, '%20'],
] as const;
const REGULAR_EXPRESSION_CHARACTERS = /[$()*+.?[\\\]^{|}]/gu;

export function unshownAssetProblems(
  assetPaths: ReadonlyArray<string>,
  builtTexts: ReadonlyArray<string>,
  readAsset: (assetPath: string) => Buffer,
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
    const addresses = embeddedAddresses(readAsset(assetPath));
    if (builtTexts.some((text) => addresses.some((address) => text.includes(address)))) {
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

function embeddedAddresses(asset: Buffer): ReadonlyArray<string> {
  let vector = asset.toString('utf8').trim();
  for (const [pattern, replacement] of encodedParts) {
    vector = vector.replaceAll(pattern, replacement);
  }
  return [`;base64,${asset.toString('base64')}`, `data:image/svg+xml,${vector}`];
}

function isBuiltImageAsset(filePath: string): boolean {
  return filePath.startsWith(ASSET_FOLDER) && isImageFile(filePath);
}
