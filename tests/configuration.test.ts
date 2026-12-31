import { expect, test } from 'vitest';
import { configurationAt, defaultConfiguration, lockedSecretProblems } from '#source/configuration';
import { writeTree } from '#tests/temporary-files';

const CONFIGURATION_PATH = 'toolkit.config.json';
const SECRET_PATH = 'toolkit.secret.json';
const homePage = {
  kilobyteBudgets: null,
  maximumRequestCount: null,
  name: null,
  outsideOrigins: [],
  path: '/',
};

test('a project without a configuration gets the defaults', () => {
  expect(configurationAt(writeTree({}))).toStrictEqual(defaultConfiguration());
  expect(configurationAt(writeTree({ [CONFIGURATION_PATH]: '[]' }))).toStrictEqual(
    defaultConfiguration(),
  );
  expect(defaultConfiguration().pages).toStrictEqual([homePage]);
});

test('a project sets only what changes, page by page', () => {
  const root = writeTree({
    [CONFIGURATION_PATH]: JSON.stringify({
      browserStorageFile: 'src/storage.ts',
      copyFolders: ['source/texts'],
      copyObjects: ['copy', 1],
      pages: [
        {
          kilobyteBudgets: { image: 400, total: 600 },
          maximumRequestCount: 40,
          name: 'privacy',
          outsideOrigins: ['https://example.com'],
          path: '/privacy/',
        },
        { kilobyteBudgets: { image: 400, total: '600' } },
      ],
      previewArguments: ['tests/screens/server.ts'],
      skippedPageChecks: { 'page-head': 'the pages sit behind a login', theme: 1 },
    }),
  });
  expect(configurationAt(root)).toStrictEqual({
    ...defaultConfiguration(),
    browserStorageFile: 'src/storage.ts',
    copyFolders: ['source/texts'],
    copyObjects: ['copy'],
    pages: [
      {
        kilobyteBudgets: { image: 400, total: 600 },
        maximumRequestCount: 40,
        name: 'privacy',
        outsideOrigins: ['https://example.com'],
        path: '/privacy/',
      },
      homePage,
    ],
    previewArguments: ['tests/screens/server.ts'],
    skippedPageChecks: { 'page-head': 'the pages sit behind a login', theme: '' },
  });
});

test('a project sets the rules that depend on it', () => {
  const settings = {
    builtSizeLimits: [
      { files: ['assets/main-*.css'], kilobytes: 40, name: 'The style' },
      { page: 'index.html' },
    ],
    centeredIcons: { classes: ['lock'] },
    isHiddenFromSearch: true,
    publicKeyFiles: ['tests/test.key'],
    reexportPaths: ['source/contract'],
  };
  const root = writeTree({ [CONFIGURATION_PATH]: JSON.stringify(settings) });
  expect(configurationAt(root)).toStrictEqual({
    ...defaultConfiguration(),
    ...settings,
    builtSizeLimits: [
      { files: ['assets/main-*.css'], kilobytes: 40, name: 'The style', page: null },
      { files: [], kilobytes: 0, name: 'A size without a name', page: 'index.html' },
    ],
    centeredIcons: { classes: ['lock'], marks: [] },
  });
});

test('the files to deliver go to the repository that the project names', () => {
  const delivery = { files: ['out/menu.pdf'], repository: 'shop/private' };
  const withRepository = JSON.stringify({ delivery });
  expect(
    configurationAt(writeTree({ [CONFIGURATION_PATH]: withRepository })).delivery,
  ).toStrictEqual(delivery);
  const withoutRepository = JSON.stringify({ delivery: { files: ['out/menu.pdf'] } });
  expect(
    configurationAt(writeTree({ [CONFIGURATION_PATH]: withoutRepository })).delivery,
  ).toBeNull();
});

test('an open secret file adds its pages and the texts to hide in the logs', () => {
  const liveSite = { address: 'https://example.com', pages: [{ path: '/' }] };
  const root = writeTree({
    [CONFIGURATION_PATH]: JSON.stringify({ liveSite }),
    [SECRET_PATH]: JSON.stringify({
      liveSitePages: [{ path: '/grapes/hidden/', texts: ['grapes'] }, {}],
      maskedTexts: ['hidden'],
      pages: [{ path: '/grapes/hidden/' }],
    }),
  });
  const { liveSite: settings, maskedTexts, pages } = configurationAt(root);
  expect(settings?.pages).toStrictEqual([
    { path: '/', texts: [] },
    { path: '/grapes/hidden/', texts: ['grapes'] },
    { path: '/', texts: [] },
  ]);
  expect(maskedTexts).toStrictEqual(['hidden', '/grapes/hidden/']);
  expect(pages.map(({ path }) => path)).toStrictEqual(['/', '/grapes/hidden/']);
});

test('a secret file still encrypted, or without a live site to join, changes nothing', () => {
  const encrypted = writeTree({ [SECRET_PATH]: '\0GITCRYPT\0pears' });
  expect(configurationAt(encrypted)).toStrictEqual(defaultConfiguration());
  const pagesOnly = writeTree({ [SECRET_PATH]: JSON.stringify({ liveSitePages: [{}] }) });
  expect(configurationAt(pagesOnly).liveSite).toBeNull();
});

test('a secret file that is still encrypted stops the checks that need it', () => {
  expect(lockedSecretProblems(writeTree({ [SECRET_PATH]: '\0GITCRYPT\0pears' }))).toStrictEqual([
    'toolkit.secret.json is still encrypted, give the workflow the git-crypt-key secret',
  ]);
  expect(lockedSecretProblems(writeTree({ [SECRET_PATH]: '{}' }))).toStrictEqual([]);
  expect(lockedSecretProblems(writeTree({}))).toStrictEqual([]);
});
