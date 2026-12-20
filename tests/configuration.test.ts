import { expect, test } from 'vitest';
import { configurationAt, defaultConfiguration } from '#source/configuration';
import { writeTree } from '#tests/temporary-files';

const CONFIGURATION_PATH = 'toolkit.config.json';
const homePage = {
  kilobyteBudgets: null,
  maximumRequestCount: null,
  outsideOrigins: [],
  path: '/',
};

test('a project without a configuration gets the defaults', () => {
  expect(configurationAt(writeTree({}))).toEqual(defaultConfiguration());
  expect(configurationAt(writeTree({ [CONFIGURATION_PATH]: '[]' }))).toEqual(
    defaultConfiguration(),
  );
  expect(defaultConfiguration().pages).toEqual([homePage]);
});

test('a project sets only what changes, page by page', () => {
  const root = writeTree({
    [CONFIGURATION_PATH]: JSON.stringify({
      browserStorageFile: 'src/storage.ts',
      copyObjects: ['copy', 1],
      pages: [
        {
          kilobyteBudgets: { image: 400, total: 600 },
          maximumRequestCount: 40,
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
        outsideOrigins: ['https://example.com'],
        path: '/privacy/',
      },
      homePage,
    ],
  });
});
