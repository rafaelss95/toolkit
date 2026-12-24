import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { naturalOrder } from '#source/checks/natural-order';
import { jsonRecord, listAt, textAt } from '#source/json-values';

const LIST_FILE_NAME = 'browsers.json';
const LINK_FOLDER = 'node_modules/.cache/toolkit/browsers';
const REVISION_PATTERN = /-\d+$/u;
const TEST_PACKAGE_FOLDER = 'node_modules/@playwright/test';

export function isEngineInstalled(engine: string): boolean {
  const isContinuousIntegration = (process.env.CI ?? '').length > 0;
  const folder = isContinuousIntegration ? null : browserFolder();
  return folder == null || readdirSync(folder).some((name) => browserName(name) === engine);
}

export function useInstalledBrowsers(root: string): void {
  const folder = browserFolder();
  if (folder == null) {
    return;
  }
  const installedNames = readdirSync(folder);
  const replacements = wantedNames(root).flatMap((wantedName) => {
    const installedName = closestName(wantedName, installedNames);
    return installedName == null ? [] : [{ installedName, wantedName }];
  });
  const missing = replacements.filter(
    ({ installedName, wantedName }) => installedName !== wantedName,
  );
  if (missing.length === 0) {
    return;
  }
  const linkFolder = join(root, LINK_FOLDER);
  for (const { installedName, wantedName } of replacements) {
    linkFolderTo(join(folder, installedName), join(linkFolder, wantedName));
  }
  process.env.PLAYWRIGHT_BROWSERS_PATH = linkFolder;
  const pairs = missing.map(
    ({ installedName, wantedName }) => `${installedName} instead of ${wantedName}`,
  );
  process.stdout.write(`this machine runs ${pairs.join(', ')}\n`);
}

function browserFolder(): string | null {
  const folder = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '';
  return existsSync(folder) ? folder : null;
}

function browserName(folderName: string): string {
  return folderName.replace(REVISION_PATTERN, '');
}

function closestName(wantedName: string, installedNames: ReadonlyArray<string>): string | null {
  if (installedNames.includes(wantedName)) {
    return wantedName;
  }
  const sameBrowserNames = installedNames.filter(
    (name) => REVISION_PATTERN.test(name) && browserName(name) === browserName(wantedName),
  );
  return sameBrowserNames.toSorted(naturalOrder).at(-1) ?? null;
}

function linkFolderTo(targetPath: string, linkPath: string): void {
  if (existsSync(linkPath)) {
    return;
  }
  mkdirSync(dirname(linkPath), { recursive: true });
  rmSync(linkPath, { force: true });
  symlinkSync(targetPath, linkPath);
}

function packageFolderBeside(folder: string, levels: ReadonlyArray<string>, name: string): string {
  return join(realpathSync(folder), ...levels, name);
}

function wantedNames(root: string): ReadonlyArray<string> {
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
  return listAt(list, ['browsers']).map((browser) => {
    const name = textAt(browser, ['name']) ?? '';
    return `${name.replaceAll('-', '_')}-${textAt(browser, ['revision']) ?? ''}`;
  });
}
