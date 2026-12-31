import { basename, extname } from 'node:path';
import type { Configuration } from '#source/configuration';
import { configuration } from '#source/configuration';

const abbreviationCheckedExtensions = new Set<string>(['.astro', '.css', '.js', '.ts', '.tsx']);
const dataExtensions = new Set<string>(['.json', '.sql']);
const imageExtensions = new Set<string>([
  '.avif',
  '.gif',
  '.jpeg',
  '.jpg',
  '.png',
  '.svg',
  '.webp',
]);
const languageCheckedExtensions = new Set<string>([
  '.astro',
  '.css',
  '.html',
  '.js',
  '.md',
  '.mjs',
  '.ts',
  '.tsx',
  '.yml',
]);
const lineEndingCheckedExtensions = new Set<string>([
  '.astro',
  '.css',
  '.html',
  '.js',
  '.json',
  '.md',
  '.mjs',
  '.svg',
  '.ts',
  '.tsx',
  '.yaml',
  '.yml',
]);
const markupExtensions = new Set<string>(['.astro', '.html']);
const moduleImportExtensions = new Set<string>([
  '.astro',
  '.cjs',
  '.css',
  '.js',
  '.mjs',
  '.ts',
  '.tsx',
]);
const scriptExtensions = new Set<string>(['.js', '.mjs', '.ts', '.tsx']);
const scriptWithCommonModuleExtensions = new Set<string>(['.cjs', '.js', '.mjs', '.ts', '.tsx']);
const typeScriptExtensions = new Set<string>(['.ts', '.tsx']);
const workflowExtensions = new Set<string>(['.yaml', '.yml']);
const BROWSER_TEST_PATTERN = /\.spec\.[jt]sx?$/u;
const INVALID_CHARACTER = '\uFFFD';
const TEST_FILE_PATTERN = /(?:^|\/)tests\/|\.(?:spec|test)\.[jt]sx?$/u;
const UNIT_TEST_PATTERN = /\.test\.[jt]sx?$/u;

export function isAbbreviationCheckedFile(filePath: string): boolean {
  return abbreviationCheckedExtensions.has(extname(filePath));
}

export function isAstroFile(filePath: string): boolean {
  return extname(filePath) === '.astro';
}

export function isBinaryText(text: string): boolean {
  return text.includes('\0') || text.includes(INVALID_CHARACTER);
}

export function isBrowserStorageFile(filePath: string): boolean {
  return normalizedPath(filePath).endsWith(configuration().browserStorageFile);
}

export function isBrowserTestFile(filePath: string): boolean {
  return BROWSER_TEST_PATTERN.test(filePath);
}

export function isCopyFile(
  filePath: string,
  { copyFile, copyFolders }: Configuration = configuration(),
): boolean {
  const path = `/${normalizedPath(filePath)}`;
  return path.endsWith(copyFile) || copyFolders.some((folder) => path.includes(`/${folder}/`));
}

export function isCssFile(filePath: string): boolean {
  return extname(filePath) === '.css';
}

export function isDataFile(filePath: string): boolean {
  return dataExtensions.has(extname(filePath));
}

export function isHtmlFile(filePath: string): boolean {
  return extname(filePath) === '.html';
}

export function isImageFile(filePath: string): boolean {
  return imageExtensions.has(extname(filePath));
}

export function isJsonFile(filePath: string): boolean {
  return extname(filePath) === '.json';
}

export function isLanguageCheckedFile(filePath: string): boolean {
  return languageCheckedExtensions.has(extname(filePath));
}

export function isLineEndingCheckedFile(filePath: string): boolean {
  return lineEndingCheckedExtensions.has(extname(filePath));
}

export function isMainCopyFile(filePath: string): boolean {
  return normalizedPath(filePath).endsWith(configuration().copyFile);
}

export function isMarkdownFile(filePath: string): boolean {
  return extname(filePath) === '.md';
}

export function isMarkupFile(filePath: string): boolean {
  return markupExtensions.has(extname(filePath));
}

export function isModuleImportFile(filePath: string): boolean {
  return moduleImportExtensions.has(extname(filePath));
}

export function isOxfmtConfigurationFile(filePath: string): boolean {
  return basename(filePath) === '.oxfmtrc.json';
}

export function isPrettierConfigurationFile(filePath: string): boolean {
  return basename(filePath) === '.prettierrc.json';
}

export function isPackageJsonFile(filePath: string): boolean {
  return basename(filePath) === 'package.json';
}

export function isPackageLockFile(filePath: string): boolean {
  return basename(filePath) === 'package-lock.json';
}

export function isScriptFile(filePath: string): boolean {
  return scriptExtensions.has(extname(filePath));
}

export function isScriptWithCommonModuleFile(filePath: string): boolean {
  return scriptWithCommonModuleExtensions.has(extname(filePath));
}

export function isSvgFile(filePath: string): boolean {
  return extname(filePath) === '.svg';
}

export function isTestFile(filePath: string): boolean {
  return TEST_FILE_PATTERN.test(normalizedPath(filePath));
}

export function isTsxFile(filePath: string): boolean {
  return extname(filePath) === '.tsx';
}

export function isTypeScriptSourceFile(filePath: string): boolean {
  return typeScriptExtensions.has(extname(filePath));
}

export function isUnitTestFile(filePath: string): boolean {
  return UNIT_TEST_PATTERN.test(filePath);
}

export function isWorkflowFile(filePath: string): boolean {
  return workflowExtensions.has(extname(filePath));
}

export function normalizedPath(filePath: string): string {
  return filePath.replaceAll('\\', '/');
}

export function relativePath(root: string, filePath: string): string {
  return normalizedPath(filePath.slice(root.length + 1));
}
