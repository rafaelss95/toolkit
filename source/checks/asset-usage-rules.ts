import type { SourceText } from '#source/checks/files';
import { isModuleImportFile } from '#source/checks/file-kinds';

const assetFolders = [
  { path: 'public/', referencePrefix: '/' },
  { path: 'src/assets/', referencePrefix: 'assets/' },
] as const;
const sourceFolders = ['source/', 'src/'] as const;
const CHECK_FOLDER = 'source/checks/';
const globCallPattern = /import\.meta\.glob(?:<[^>]*>)?\(\s*['"]\/([^'"]+)['"]/gu;
const globWildcardPattern = /\*\*\/|\*+/gu;
const regularExpressionCharacters = /[$()+.?[\\\]^{|}]/gu;
const platformFilePaths = new Set<string>([
  'public/_headers',
  'public/_redirects',
  'public/ads.txt',
  'public/favicon.ico',
  'public/robots.txt',
  'public/sitemap.xml',
]);
const SITE_CONFIG_PATH = 'astro.config.ts';
const WELL_KNOWN_FOLDER = 'public/.well-known/';

export function isAssetUsageSource(filePath: string): boolean {
  if (filePath.startsWith(CHECK_FOLDER) || !isModuleImportFile(filePath)) {
    return false;
  }
  return (
    filePath === SITE_CONFIG_PATH || sourceFolders.some((folder) => filePath.startsWith(folder))
  );
}

export function assetUsageProblems(
  filePaths: ReadonlyArray<string>,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  const globPatterns = sourceTexts.flatMap(({ text }) => globFilePatterns(text));
  for (const filePath of filePaths) {
    const reference = assetReference(filePath);
    if (
      reference == null ||
      sourceTexts.some(({ text }) => text.includes(reference)) ||
      globPatterns.some((pattern) => pattern.test(filePath))
    ) {
      continue;
    }
    problems.push(`${filePath} is not used by the site`);
  }
  return problems;
}

function assetReference(filePath: string): string | null {
  if (
    isModuleImportFile(filePath) ||
    filePath.startsWith(WELL_KNOWN_FOLDER) ||
    platformFilePaths.has(filePath)
  ) {
    return null;
  }
  for (const { path, referencePrefix } of assetFolders) {
    if (filePath.startsWith(path)) {
      return `${referencePrefix}${filePath.slice(path.length)}`;
    }
  }
  return null;
}

function globFilePatterns(text: string): ReadonlyArray<RegExp> {
  const patterns: RegExp[] = [];
  for (const [, glob = ''] of text.matchAll(globCallPattern)) {
    const escaped = glob.replaceAll(regularExpressionCharacters, String.raw`\$&`);
    patterns.push(new RegExp(`^${escaped.replaceAll(globWildcardPattern, wildcardSource)}$`, 'u'));
  }
  return patterns;
}

function wildcardSource(wildcard: string): string {
  switch (wildcard) {
    case '*':
      return '[^/]*';
    case '**/':
      return '(?:.*/)?';
  }
  return '.*';
}
