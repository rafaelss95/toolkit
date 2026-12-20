import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isRecord } from '#source/json-values';

const CONFIGURATION_FILE_NAME = 'toolkit.config.json';
const defaults: Configuration = {
  browserStorageFile: 'src/scripts/browser-storage.ts',
  copyFile: 'source/copy.ts',
  copyObjects: ['copy'],
  generatedFiles: [],
  hexColorIgnoredFolders: [],
  liveSite: null,
  pages: [pageSettings({ path: '/' })],
  screenshotTime: '2026-01-15T12:00:00Z',
  styleFolders: ['src'],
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
    browserStorageFile: text(own.browserStorageFile) ?? defaults.browserStorageFile,
    copyFile: text(own.copyFile) ?? defaults.copyFile,
    copyObjects: stringList(own.copyObjects) ?? defaults.copyObjects,
    generatedFiles: generatedList(own.generatedFiles),
    hexColorIgnoredFolders:
      stringList(own.hexColorIgnoredFolders) ?? defaults.hexColorIgnoredFolders,
    liveSite: liveSiteSettings(own.liveSite),
    pages: pageList(own.pages) ?? defaults.pages,
    screenshotTime: text(own.screenshotTime) ?? defaults.screenshotTime,
    styleFolders: stringList(own.styleFolders) ?? defaults.styleFolders,
  };
}

export function defaultConfiguration(): Configuration {
  return defaults;
}

function generatedList(value: unknown): ReadonlyArray<GeneratedSettings> {
  const outputs: GeneratedSettings[] = [];
  for (const output of Array.isArray(value) ? value : []) {
    const script = isRecord(output) ? text(output.script) : null;
    if (!isRecord(output) || script == null) {
      throw new Error(`${CONFIGURATION_FILE_NAME} has an item of generatedFiles without a script`);
    }
    outputs.push({
      entries: stringList(output.entries) ?? [],
      files: stringList(output.files) ?? [],
      ignoredInputs: stringList(output.ignoredInputs) ?? [],
      inputs: stringList(output.inputs) ?? [],
      script,
    });
  }
  return outputs;
}

function livePageList(value: unknown): ReadonlyArray<LivePageSettings> {
  const pages: LivePageSettings[] = [];
  for (const page of Array.isArray(value) ? value : []) {
    const settings = isRecord(page) ? page : {};
    pages.push({ path: text(settings.path) ?? '/', texts: stringList(settings.texts) ?? [] });
  }
  return pages.length === 0 ? [{ path: '/', texts: [] }] : pages;
}

function liveSiteSettings(value: unknown): LiveSiteSettings | null {
  if (!isRecord(value)) {
    return null;
  }
  const address = text(value.address);
  if (address == null) {
    throw new Error(`${CONFIGURATION_FILE_NAME} has a liveSite without an address`);
  }
  return {
    address,
    deployCheck: text(value.deployCheck),
    pages: livePageList(value.pages),
    script: text(value.script),
  };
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
    path: text(page.path) ?? '/',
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

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export type Configuration = {
  browserStorageFile: string;
  copyFile: string;
  copyObjects: ReadonlyArray<string>;
  generatedFiles: ReadonlyArray<GeneratedSettings>;
  hexColorIgnoredFolders: ReadonlyArray<string>;
  liveSite: LiveSiteSettings | null;
  pages: ReadonlyArray<PageSettings>;
  screenshotTime: string;
  styleFolders: ReadonlyArray<string>;
};

export type GeneratedSettings = {
  entries: ReadonlyArray<string>;
  files: ReadonlyArray<string>;
  ignoredInputs: ReadonlyArray<string>;
  inputs: ReadonlyArray<string>;
  script: string;
};

export type LivePageSettings = { path: string; texts: ReadonlyArray<string> };

export type LiveSiteSettings = {
  address: string;
  deployCheck: string | null;
  pages: ReadonlyArray<LivePageSettings>;
  script: string | null;
};

export type PageSettings = {
  kilobyteBudgets: Readonly<Record<string, number>> | null;
  maximumRequestCount: number | null;
  outsideOrigins: ReadonlyArray<string>;
  path: string;
};
