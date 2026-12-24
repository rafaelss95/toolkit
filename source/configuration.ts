import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { JsonRecord } from '#source/json-values';
import { GeneratedScriptError } from '#source/errors/generated-script-error';
import { LiveSiteAddressError } from '#source/errors/live-site-address-error';
import { isEncryptedFile } from '#source/git-crypt';
import { isRecord } from '#source/json-values';

export const CONFIGURATION_FILE_NAME = 'toolkit.config.json';
export const SECRET_FILE_NAME = 'toolkit.secret.json';
const defaults: Configuration = {
  browserStorageFile: 'src/scripts/browser-storage.ts',
  copyFile: 'source/copy.ts',
  copyObjects: ['copy'],
  delivery: null,
  generatedFiles: [],
  hexColorIgnoredFolders: [],
  liveSite: null,
  maskedTexts: [],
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
  const own = settingsFile(join(root, CONFIGURATION_FILE_NAME));
  const secret = settingsFile(join(root, SECRET_FILE_NAME));
  const base = own == null ? defaults : ownConfiguration(own);
  return secret == null ? base : withSecret(base, secret);
}

export function lockedSecretProblems(root: string): ReadonlyArray<string> {
  const path = join(root, SECRET_FILE_NAME);
  return existsSync(path) && isEncryptedFile(readFileSync(path))
    ? [`${SECRET_FILE_NAME} is still encrypted, give the workflow the git-crypt-key secret`]
    : [];
}

export function defaultConfiguration(): Configuration {
  return defaults;
}

function deliverySettings(value: unknown): DeliverySettings | null {
  const repository = isRecord(value) ? text(value.repository) : null;
  if (!isRecord(value) || repository == null) {
    return null;
  }
  return { files: stringList(value.files) ?? [], repository };
}

function generatedList(value: unknown): ReadonlyArray<GeneratedSettings> {
  const outputs: GeneratedSettings[] = [];
  for (const output of Array.isArray(value) ? value : []) {
    const script = isRecord(output) ? text(output.script) : null;
    if (!isRecord(output) || script == null) {
      throw new GeneratedScriptError(CONFIGURATION_FILE_NAME);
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
  const pages = livePageItems(value);
  return pages.length === 0 ? [{ path: '/', texts: [] }] : pages;
}

function liveSiteSettings(value: unknown): LiveSiteSettings | null {
  if (!isRecord(value)) {
    return null;
  }
  const address = text(value.address);
  if (address == null) {
    throw new LiveSiteAddressError(CONFIGURATION_FILE_NAME);
  }
  return {
    address,
    deployCheck: text(value.deployCheck),
    pages: livePageList(value.pages),
    script: text(value.script),
  };
}

function livePageItems(value: unknown): ReadonlyArray<LivePageSettings> {
  const pages: LivePageSettings[] = [];
  for (const page of Array.isArray(value) ? value : []) {
    const settings = isRecord(page) ? page : {};
    pages.push({ path: text(settings.path) ?? '/', texts: stringList(settings.texts) ?? [] });
  }
  return pages;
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

function ownConfiguration(own: JsonRecord): Configuration {
  return {
    browserStorageFile: text(own.browserStorageFile) ?? defaults.browserStorageFile,
    copyFile: text(own.copyFile) ?? defaults.copyFile,
    copyObjects: stringList(own.copyObjects) ?? defaults.copyObjects,
    delivery: deliverySettings(own.delivery),
    generatedFiles: generatedList(own.generatedFiles),
    hexColorIgnoredFolders:
      stringList(own.hexColorIgnoredFolders) ?? defaults.hexColorIgnoredFolders,
    liveSite: liveSiteSettings(own.liveSite),
    maskedTexts: [],
    pages: pageList(own.pages) ?? defaults.pages,
    screenshotTime: text(own.screenshotTime) ?? defaults.screenshotTime,
    styleFolders: stringList(own.styleFolders) ?? defaults.styleFolders,
  };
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
    name: text(page.name),
    outsideOrigins: stringList(page.outsideOrigins) ?? [],
    path: text(page.path) ?? '/',
  };
}

function settingsFile(path: string): JsonRecord | null {
  if (!existsSync(path)) {
    return null;
  }
  const content = readFileSync(path);
  if (isEncryptedFile(content)) {
    return null;
  }
  const settings: unknown = JSON.parse(content.toString('utf8'));
  return isRecord(settings) ? settings : null;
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

function withSecret(base: Configuration, secret: JsonRecord): Configuration {
  const { liveSite, pages } = base;
  const secretLivePages = livePageItems(secret.liveSitePages);
  const secretPages = pageList(secret.pages) ?? [];
  const secretPaths = [secretLivePages, secretPages]
    .flat()
    .flatMap(({ path }) => (path.replaceAll('/', '').length > 0 ? [path] : []));
  return {
    ...base,
    liveSite:
      liveSite == null ? null : { ...liveSite, pages: [liveSite.pages, secretLivePages].flat() },
    maskedTexts: [...new Set([stringList(secret.maskedTexts) ?? [], secretPaths].flat())],
    pages: [pages, secretPages].flat(),
  };
}

export type Configuration = {
  browserStorageFile: string;
  copyFile: string;
  copyObjects: ReadonlyArray<string>;
  delivery: DeliverySettings | null;
  generatedFiles: ReadonlyArray<GeneratedSettings>;
  hexColorIgnoredFolders: ReadonlyArray<string>;
  liveSite: LiveSiteSettings | null;
  maskedTexts: ReadonlyArray<string>;
  pages: ReadonlyArray<PageSettings>;
  screenshotTime: string;
  styleFolders: ReadonlyArray<string>;
};

export type DeliverySettings = { files: ReadonlyArray<string>; repository: string };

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
  name: string | null;
  outsideOrigins: ReadonlyArray<string>;
  path: string;
};
