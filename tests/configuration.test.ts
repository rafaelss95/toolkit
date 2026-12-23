import { expect, test } from 'vitest';
import { configurationAt, defaultConfiguration, lockedSecretProblems } from '#source/configuration';
import { writeTree } from '#tests/temporary-files';

const configurationPath = 'toolkit.config.json';
const secretPath = 'toolkit.secret.json';
const homePage = {
  kilobyteBudgets: null,
  maximumRequestCount: null,
  name: null,
  outsideOrigins: [],
  path: '/',
};

test('a project without a configuration gets the defaults', () => {
  expect(configurationAt(writeTree({}))).toEqual(defaultConfiguration());
  expect(configurationAt(writeTree({ [configurationPath]: '[]' }))).toEqual(defaultConfiguration());
  expect(defaultConfiguration().pages).toEqual([homePage]);
});

test('a project sets only what changes, page by page', () => {
  const root = writeTree({
    [configurationPath]: JSON.stringify({
      browserStorageFile: 'src/storage.ts',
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
    }),
  });
  expect(configurationAt(root)).toEqual({
    ...defaultConfiguration(),
    browserStorageFile: 'src/storage.ts',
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
  });
});

test('the files to deliver go to the repository that the project names', () => {
  const delivery = { files: ['out/menu.pdf'], repository: 'shop/private' };
  const withRepository = JSON.stringify({ delivery });
  expect(configurationAt(writeTree({ [configurationPath]: withRepository })).delivery).toEqual(
    delivery,
  );
  const withoutRepository = JSON.stringify({ delivery: { files: ['out/menu.pdf'] } });
  expect(
    configurationAt(writeTree({ [configurationPath]: withoutRepository })).delivery,
  ).toBeNull();
});

test('an open secret file adds its pages and the texts to hide in the logs', () => {
  const liveSite = { address: 'https://example.com', pages: [{ path: '/' }] };
  const root = writeTree({
    [configurationPath]: JSON.stringify({ liveSite }),
    [secretPath]: JSON.stringify({
      liveSitePages: [{ path: '/grapes/hidden/', texts: ['grapes'] }, {}],
      maskedTexts: ['hidden'],
      pages: [{ path: '/grapes/hidden/' }],
    }),
  });
  const { liveSite: settings, maskedTexts, pages } = configurationAt(root);
  expect(settings?.pages).toEqual([
    { path: '/', texts: [] },
    { path: '/grapes/hidden/', texts: ['grapes'] },
    { path: '/', texts: [] },
  ]);
  expect(maskedTexts).toEqual(['hidden', '/grapes/hidden/']);
  expect(pages.map(({ path }) => path)).toEqual(['/', '/grapes/hidden/']);
});

test('a secret file still encrypted, or without a live site to join, changes nothing', () => {
  const encrypted = writeTree({ [secretPath]: '\0GITCRYPT\0pears' });
  expect(configurationAt(encrypted)).toEqual(defaultConfiguration());
  const pagesOnly = writeTree({ [secretPath]: JSON.stringify({ liveSitePages: [{}] }) });
  expect(configurationAt(pagesOnly).liveSite).toBeNull();
});

test('a secret file that is still encrypted stops the checks that need it', () => {
  expect(lockedSecretProblems(writeTree({ [secretPath]: '\0GITCRYPT\0pears' }))).toEqual([
    'toolkit.secret.json is still encrypted, give the workflow the git-crypt-key secret',
  ]);
  expect(lockedSecretProblems(writeTree({ [secretPath]: '{}' }))).toEqual([]);
  expect(lockedSecretProblems(writeTree({}))).toEqual([]);
});
