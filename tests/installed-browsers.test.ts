import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { isEngineInstalled, useInstalledBrowsers } from '#source/installed-browsers';
import { writeTree } from '#tests/temporary-files';

const BROWSER_LIST = JSON.stringify({
  browsers: [
    { name: 'chromium', revision: '1200' },
    { name: 'chromium-headless-shell', revision: '1200' },
    { name: 'webkit', revision: '2300', revisionOverrides: { mac14: '2200' } },
  ],
});
const PACKAGE_FOLDER = 'node_modules/@playwright/test';

beforeEach(() => {
  vi.stubEnv('CI', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function browserFolder(names: ReadonlyArray<string>): string {
  return writeTree(Object.fromEntries(names.map((name) => [`${name}/program`, name])));
}

function project(): string {
  return writeTree({
    [`${PACKAGE_FOLDER}/package.json`]: '{}',
    'node_modules/playwright-core/browsers.json': BROWSER_LIST,
    'node_modules/playwright-core/package.json': '{}',
    'node_modules/playwright/package.json': '{}',
  });
}

function programOf(name: string): string {
  return readFileSync(join(process.env.PLAYWRIGHT_BROWSERS_PATH ?? '', name, 'program'), 'utf8');
}

test('the newest installed revision takes the place of the one the project asks for', () => {
  const folder = browserFolder([
    'chromium-1200',
    'chromium_headless_shell-1190',
    'chromium_headless_shell-990',
  ]);
  vi.stubEnv('PLAYWRIGHT_BROWSERS_PATH', folder);
  const root = project();
  useInstalledBrowsers(root);
  expect(programOf('chromium-1200')).toBe('chromium-1200');
  expect(programOf('chromium_headless_shell-1200')).toBe('chromium_headless_shell-1190');
  vi.stubEnv('PLAYWRIGHT_BROWSERS_PATH', folder);
  useInstalledBrowsers(root);
  expect(programOf('chromium_headless_shell-1200')).toBe('chromium_headless_shell-1190');
  expect(isEngineInstalled('webkit')).toBe(false);
});

test('the place follows a newer revision, another folder, and a folder with a relative path', () => {
  const root = project();
  vi.stubEnv('PLAYWRIGHT_BROWSERS_PATH', browserFolder(['chromium-1100', 'firefox-900']));
  useInstalledBrowsers(root);
  expect(programOf('chromium-1200')).toBe('chromium-1100');
  const newerFolder = browserFolder([
    'chromium-1100',
    'chromium-1150',
    'webkit-2250',
    'webkit_mac14-2200',
  ]);
  vi.stubEnv('PLAYWRIGHT_BROWSERS_PATH', relative(process.cwd(), newerFolder));
  useInstalledBrowsers(root);
  expect(programOf('chromium-1200')).toBe('chromium-1150');
  expect(programOf('webkit-2300')).toBe('webkit-2250');
  expect(programOf('webkit_mac14-2200')).toBe('webkit_mac14-2200');
  expect(isEngineInstalled('firefox')).toBe(false);
  expect(isEngineInstalled('webkit')).toBe(true);
});

test('the shell of Chromium alone counts as Chromium', () => {
  vi.stubEnv('PLAYWRIGHT_BROWSERS_PATH', browserFolder(['chromium_headless_shell-1200']));
  expect(isEngineInstalled('chromium')).toBe(true);
});

test('the folder of the browsers stays when nothing in it can take a place', () => {
  const folder = browserFolder(['chromium-1200', 'chromium_headless_shell-1200']);
  vi.stubEnv('PLAYWRIGHT_BROWSERS_PATH', folder);
  useInstalledBrowsers(project());
  useInstalledBrowsers(writeTree({}));
  expect(process.env.PLAYWRIGHT_BROWSERS_PATH).toBe(folder);
  expect(isEngineInstalled('chromium')).toBe(true);
});

test('a missing engine is never left out in CI, which needs every one', () => {
  vi.stubEnv('PLAYWRIGHT_BROWSERS_PATH', browserFolder(['chromium-1200']));
  expect(isEngineInstalled('webkit')).toBe(false);
  vi.stubEnv('CI', 'true');
  expect(isEngineInstalled('webkit')).toBe(true);
});

test('a machine that does not say where its browsers are leaves the choice to Playwright', () => {
  vi.stubEnv('PLAYWRIGHT_BROWSERS_PATH', '');
  useInstalledBrowsers(project());
  expect(process.env.PLAYWRIGHT_BROWSERS_PATH).toBe('');
  expect(isEngineInstalled('webkit')).toBe(true);
});
