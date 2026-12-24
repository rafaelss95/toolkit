import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { naturalOrder } from '#source/checks/natural-order';
import { jsonRecord, listAt, textAt, valueAt } from '#source/json-values';

const LIST_FILE_NAME = 'browsers.json';
const LINK_FOLDER = 'node_modules/.cache/toolkit/browsers';
const REVISION_PATTERN = /-\d+$/u;
const TEST_PACKAGE_FOLDER = 'node_modules/@playwright/test';

export function isEngineInstalled(engine: string): boolean {
  const isContinuousIntegration = (process.env.CI ?? '').length > 0;
  const folder = isContinuousIntegration ? null : browserFolder();
  return (
    folder == null ||
    readdirSync(folder).some(
      (name) => browserName(name) === engine || name.startsWith(`${engine}_`),
    )
  );
}

export function useInstalledBrowsers(root: string): void {
  const folder = browserFolder();
  if (folder == null) {
    return;
  }
  const installedNames = readdirSync(folder);
  const replacements = missingNames(root, installedNames).flatMap((missingName) => {
    const installedName = newestName(missingName, installedNames);
    return installedName == null ? [] : [{ installedName, linkName: missingName }];
  });
  if (replacements.length === 0) {
    return;
  }
  const linkFolder = join(root, LINK_FOLDER);
  const ownLinks = installedNames.map((name) => ({ installedName: name, linkName: name }));
  linkBrowsers(folder, linkFolder, [ownLinks, replacements].flat());
  process.env.PLAYWRIGHT_BROWSERS_PATH = linkFolder;
  const pairs = replacements.map(
    ({ installedName, linkName }) => `${installedName} instead of ${linkName}`,
  );
  process.stdout.write(`this machine runs ${pairs.join(', ')}\n`);
}

function browserFolder(): string | null {
  const folder = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '';
  return existsSync(folder) ? resolve(folder) : null;
}

function browserName(folderName: string): string {
  return folderName.replace(REVISION_PATTERN, '');
}

function linkBrowsers(folder: string, linkFolder: string, links: ReadonlyArray<BrowserLink>): void {
  mkdirSync(linkFolder, { recursive: true });
  const linkNames = new Set(links.map(({ linkName }) => linkName));
  for (const name of readdirSync(linkFolder)) {
    if (linkNames.has(name)) {
      continue;
    }
    rmSync(join(linkFolder, name), { force: true });
  }
  for (const { installedName, linkName } of links) {
    const linkPath = join(linkFolder, linkName);
    const targetPath = join(folder, installedName);
    if (existsSync(linkPath) && realpathSync(linkPath) === realpathSync(targetPath)) {
      continue;
    }
    rmSync(linkPath, { force: true });
    symlinkSync(targetPath, linkPath);
  }
}

function newestName(missingName: string, installedNames: ReadonlyArray<string>): string | null {
  const sameBrowserNames = installedNames.filter(
    (name) => REVISION_PATTERN.test(name) && browserName(name) === browserName(missingName),
  );
  return sameBrowserNames.toSorted(naturalOrder).at(-1) ?? null;
}

function packageFolderBeside(folder: string, levels: ReadonlyArray<string>, name: string): string {
  return join(realpathSync(folder), ...levels, name);
}

function missingNames(root: string, installedNames: ReadonlyArray<string>): ReadonlyArray<string> {
  const names: string[] = [];
  for (const browser of pinnedBrowsers(root)) {
    const hasOneRevision = valueAt(browser, ['revisionOverrides']) == null;
    const revision = textAt(browser, ['revision']) ?? '';
    const name = `${(textAt(browser, ['name']) ?? '').replaceAll('-', '_')}-${revision}`;
    if (hasOneRevision && !installedNames.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function pinnedBrowsers(root: string): ReadonlyArray<unknown> {
  const testFolder = join(root, TEST_PACKAGE_FOLDER);
  if (!existsSync(testFolder)) {
    return [];
  }
  const runnerFolder = packageFolderBeside(testFolder, ['..', '..'], 'playwright');
  if (!existsSync(runnerFolder)) {
    return [];
  }
  const listPath = join(
    packageFolderBeside(runnerFolder, ['..'], 'playwright-core'),
    LIST_FILE_NAME,
  );
  const list = existsSync(listPath) ? jsonRecord(readFileSync(listPath, 'utf8')) : null;
  return listAt(list, ['browsers']);
}

type BrowserLink = { installedName: string; linkName: string };
