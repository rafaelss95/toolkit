import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isRecord } from '#source/json-values';

const CONFIGURATION_FILE_NAME = 'toolkit.config.json';
const defaults: Configuration = {
  browserStorageFile: 'src/scripts/browser-storage.ts',
  copyFile: 'source/copy.ts',
  copyObjects: ['copy'],
  hexColorIgnoredFolders: [],
  pages: [pageSettings({ path: '/' })],
  screenshotTime: '2026-01-15T12:00:00Z',
};
let loadedConfiguration: Configuration | null = null;

export function configuration(): Configuration {
  loadedConfiguration ??= configurationAt(process.cwd());
  return loadedConfiguration;
}

export function configurationAt(root: string): Configuration {
  const path = join(root, CONFIGURATION_FILE_NAME);
  if (!existsSync(path)) {
    return defaults;
  }
  const own: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!isRecord(own)) {
    return defaults;
  }
  return {
    browserStorageFile:
      typeof own.browserStorageFile === 'string'
        ? own.browserStorageFile
        : defaults.browserStorageFile,
    copyFile: typeof own.copyFile === 'string' ? own.copyFile : defaults.copyFile,
    copyObjects: stringList(own.copyObjects) ?? defaults.copyObjects,
    hexColorIgnoredFolders:
      stringList(own.hexColorIgnoredFolders) ?? defaults.hexColorIgnoredFolders,
    pages: pageList(own.pages) ?? defaults.pages,
    screenshotTime:
      typeof own.screenshotTime === 'string' ? own.screenshotTime : defaults.screenshotTime,
  };
}

export function defaultConfiguration(): Configuration {
  return defaults;
}

function numbersByName(value: unknown): Readonly<Record<string, number>> | null {
  if (!isRecord(value)) {
    return null;
  }
  const numbers: [string, number][] = [];
  for (const [name, number] of Object.entries(value)) {
    if (typeof number !== 'number') {
      return null;
    }
    numbers.push([name, number]);
  }
  return Object.fromEntries(numbers);
}

function pageList(value: unknown): ReadonlyArray<PageSettings> | null {
  return Array.isArray(value) ? value.map((page) => pageSettings(page)) : null;
}

function pageSettings(value: unknown): PageSettings {
  const page = isRecord(value) ? value : {};
  return {
    kilobyteBudgets: numbersByName(page.kilobyteBudgets),
    maximumRequestCount:
      typeof page.maximumRequestCount === 'number' ? page.maximumRequestCount : null,
    outsideOrigins: stringList(page.outsideOrigins) ?? [],
    path: typeof page.path === 'string' ? page.path : '/',
  };
}

function stringList(value: unknown): ReadonlyArray<string> | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const strings: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      continue;
    }
    strings.push(item);
  }
  return strings;
}

export type Configuration = {
  browserStorageFile: string;
  copyFile: string;
  copyObjects: ReadonlyArray<string>;
  hexColorIgnoredFolders: ReadonlyArray<string>;
  pages: ReadonlyArray<PageSettings>;
  screenshotTime: string;
};

export type PageSettings = {
  kilobyteBudgets: Readonly<Record<string, number>> | null;
  maximumRequestCount: number | null;
  outsideOrigins: ReadonlyArray<string>;
  path: string;
};
