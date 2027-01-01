import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { JsonRecord } from '#source/json-values';
import { GeneratedScriptError } from '#source/errors/generated-script-error';
import { LiveSiteAddressError } from '#source/errors/live-site-address-error';
import { isEncryptedFile } from '#source/git-crypt';
import { isRecord, listAt, numberAt, textAt, valueAt } from '#source/json-values';

export const CONFIGURATION_FILE_NAME = 'toolkit.config.json';
export const SECRET_FILE_NAME = 'toolkit.secret.json';
const defaults: Configuration = {
  browserStorageFile: 'src/scripts/browser-storage.ts',
  builtSizeLimits: [],
  centeredIcons: null,
  copyFile: 'source/copy.ts',
  copyFolders: [],
  copyObjects: ['copy'],
  delivery: null,
  generatedFiles: [],
  hexColorIgnoredFolders: [],
  isHiddenFromSearch: false,
  liveSite: null,
  maskedTexts: [],
  pages: [pageSettings({ path: '/' })],
  previewArguments: [],
  publicKeyFiles: [],
  reexportPaths: [],
  screenshotTime: '2026-01-15T12:00:00Z',
  skippedPageChecks: {},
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

function centeredIconSettings(value: unknown): CenteredIcons | null {
  return isRecord(value)
    ? { classes: textsAt(value, 'classes') ?? [], marks: textsAt(value, 'marks') ?? [] }
    : null;
}

function deliverySettings(value: unknown): DeliverySettings | null {
  const repository = textAt(value, ['repository']);
  return repository == null ? null : { files: textsAt(value, 'files') ?? [], repository };
}

function generatedSettings(value: unknown): GeneratedSettings {
  const script = textAt(value, ['script']);
  if (script == null) {
    throw new GeneratedScriptError(CONFIGURATION_FILE_NAME);
  }
  return {
    entries: textsAt(value, 'entries') ?? [],
    files: textsAt(value, 'files') ?? [],
    ignoredInputs: textsAt(value, 'ignoredInputs') ?? [],
    inputs: textsAt(value, 'inputs') ?? [],
    script,
  };
}

function livePageSettings(value: unknown): LivePageSettings {
  return { path: textAt(value, ['path']) ?? '/', texts: textsAt(value, 'texts') ?? [] };
}

function liveSiteSettings(value: unknown): LiveSiteSettings | null {
  if (!isRecord(value)) {
    return null;
  }
  const address = textAt(value, ['address']);
  if (address == null) {
    throw new LiveSiteAddressError(CONFIGURATION_FILE_NAME);
  }
  const pages = listAt(value, ['pages']).map((page) => livePageSettings(page));
  return {
    address,
    deployCheck: textAt(value, ['deployCheck']),
    pages: pages.length === 0 ? [livePageSettings(null)] : pages,
    script: textAt(value, ['script']),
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

function ownConfiguration(own: JsonRecord): Configuration {
  return {
    browserStorageFile: textAt(own, ['browserStorageFile']) ?? defaults.browserStorageFile,
    builtSizeLimits: listAt(own, ['builtSizeLimits']).map((limit) => sizeLimit(limit)),
    centeredIcons: centeredIconSettings(own.centeredIcons),
    copyFile: textAt(own, ['copyFile']) ?? defaults.copyFile,
    copyFolders: textsOr(own, 'copyFolders', defaults.copyFolders),
    copyObjects: textsOr(own, 'copyObjects', defaults.copyObjects),
    delivery: deliverySettings(own.delivery),
    generatedFiles: listAt(own, ['generatedFiles']).map((output) => generatedSettings(output)),
    hexColorIgnoredFolders: textsOr(own, 'hexColorIgnoredFolders', defaults.hexColorIgnoredFolders),
    isHiddenFromSearch: own.isHiddenFromSearch === true,
    liveSite: liveSiteSettings(own.liveSite),
    maskedTexts: [],
    pages: Array.isArray(own.pages) ? pageList(own) : defaults.pages,
    previewArguments: textsOr(own, 'previewArguments', defaults.previewArguments),
    publicKeyFiles: textsOr(own, 'publicKeyFiles', defaults.publicKeyFiles),
    reexportPaths: textsOr(own, 'reexportPaths', defaults.reexportPaths),
    screenshotTime: textAt(own, ['screenshotTime']) ?? defaults.screenshotTime,
    skippedPageChecks: textsByName(own.skippedPageChecks),
    styleFolders: textsOr(own, 'styleFolders', defaults.styleFolders),
  };
}

function pageList(settings: JsonRecord): ReadonlyArray<PageSettings> {
  return listAt(settings, ['pages']).map((page) => pageSettings(page));
}

function pageSettings(value: unknown): PageSettings {
  return {
    kilobyteBudgets: numbersByName(valueAt(value, ['kilobyteBudgets'])),
    maximumRequestCount: numberAt(value, ['maximumRequestCount']),
    name: textAt(value, ['name']),
    outsideOrigins: textsAt(value, 'outsideOrigins') ?? [],
    path: textAt(value, ['path']) ?? '/',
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

function sizeLimit(value: unknown): SizeLimit {
  return {
    files: textsAt(value, 'files') ?? [],
    kilobytes: numberAt(value, ['kilobytes']) ?? 0,
    name: textAt(value, ['name']) ?? 'A size without a name',
    page: textAt(value, ['page']),
  };
}

function textsAt(value: unknown, key: string): ReadonlyArray<string> | null {
  const list = valueAt(value, [key]);
  return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : null;
}

function textsOr(
  value: unknown,
  key: string,
  fallbacks: ReadonlyArray<string>,
): ReadonlyArray<string> {
  return textsAt(value, key) ?? fallbacks;
}

function textsByName(value: unknown): Readonly<Record<string, string>> {
  return isRecord(value)
    ? Object.fromEntries(
        Object.entries(value).map(([name, text]) => [name, typeof text === 'string' ? text : '']),
      )
    : {};
}

function withSecret(base: Configuration, secret: JsonRecord): Configuration {
  const { liveSite, pages } = base;
  const secretLivePages = listAt(secret, ['liveSitePages']).map((page) => livePageSettings(page));
  const secretPages = pageList(secret);
  const secretPaths = [secretLivePages, secretPages]
    .flat()
    .flatMap(({ path }) => (path.replaceAll('/', '').length > 0 ? [path] : []));
  return {
    ...base,
    liveSite:
      liveSite == null ? null : { ...liveSite, pages: [liveSite.pages, secretLivePages].flat() },
    maskedTexts: [...new Set([textsAt(secret, 'maskedTexts') ?? [], secretPaths].flat())],
    pages: [pages, secretPages].flat(),
  };
}

export type CenteredIcons = { classes: ReadonlyArray<string>; marks: ReadonlyArray<string> };

export type Configuration = {
  browserStorageFile: string;
  builtSizeLimits: ReadonlyArray<SizeLimit>;
  centeredIcons: CenteredIcons | null;
  copyFile: string;
  copyFolders: ReadonlyArray<string>;
  copyObjects: ReadonlyArray<string>;
  delivery: DeliverySettings | null;
  generatedFiles: ReadonlyArray<GeneratedSettings>;
  hexColorIgnoredFolders: ReadonlyArray<string>;
  isHiddenFromSearch: boolean;
  liveSite: LiveSiteSettings | null;
  maskedTexts: ReadonlyArray<string>;
  pages: ReadonlyArray<PageSettings>;
  previewArguments: ReadonlyArray<string>;
  publicKeyFiles: ReadonlyArray<string>;
  reexportPaths: ReadonlyArray<string>;
  screenshotTime: string;
  skippedPageChecks: Readonly<Record<string, string>>;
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

export type SizeLimit = {
  files: ReadonlyArray<string>;
  kilobytes: number;
  name: string;
  page: string | null;
};
