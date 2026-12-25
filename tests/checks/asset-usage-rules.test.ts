import { expect, test } from 'vitest';
import { isAssetUsageSource, assetUsageProblems } from '#source/checks/asset-usage-rules';

test('site code counts as a place that uses assets', () => {
  expect(isAssetUsageSource('astro.config.ts')).toBe(true);
  expect(isAssetUsageSource('source/catalog.ts')).toBe(true);
  expect(isAssetUsageSource('migrations/0002_create_products.sql')).toBe(true);
  expect(isAssetUsageSource('src/components/Card.astro')).toBe(true);
  expect(isAssetUsageSource('src/styles/theme.css')).toBe(true);
  expect(isAssetUsageSource('source/checks/asset-usage-rules.ts')).toBe(false);
  expect(isAssetUsageSource('tests/catalog.test.ts')).toBe(false);
  expect(isAssetUsageSource('docs/migrations/notes.sql')).toBe(false);
  expect(isAssetUsageSource('README.md')).toBe(false);
  expect(isAssetUsageSource('src/assets/stone.svg')).toBe(false);
});

test('an asset that no site code mentions is reported', () => {
  const sourceTexts = [
    { filePath: 'src/assets/images.ts', text: 'import stone from "#assets/shapes/stone.svg";' },
    { filePath: 'src/layouts/Page.astro', text: '<link href="/icon.svg" rel="icon" />' },
  ];
  expect(
    assetUsageProblems(
      [
        'public/_headers',
        'public/icon.svg',
        'public/old-banner.png',
        'src/assets/images.ts',
        'src/assets/shapes/moon.svg',
        'src/assets/shapes/stone.svg',
        'src/components/Card.astro',
      ],
      sourceTexts,
    ),
  ).toStrictEqual([
    'public/old-banner.png is not used by the site',
    'src/assets/shapes/moon.svg is not used by the site',
  ]);
});

test('an asset that a database migration stores counts as used', () => {
  const sourceTexts = [
    {
      filePath: 'migrations/0002_create_products.sql',
      text: "INSERT INTO products (image) VALUES ('/assets/products/box.svg');",
    },
  ];
  expect(
    assetUsageProblems(
      ['public/assets/products/bag.svg', 'public/assets/products/box.svg'],
      sourceTexts,
    ),
  ).toStrictEqual(['public/assets/products/bag.svg is not used by the site']);
});

test('a file that a browser or a search engine asks for by its name is not reported', () => {
  const filePaths = [
    'public/.well-known/security.txt',
    'public/_redirects',
    'public/ads.txt',
    'public/favicon.ico',
    'public/robots.txt',
    'public/sitemap.xml',
  ];
  expect(assetUsageProblems(filePaths, [])).toStrictEqual([]);
});

test('an asset matched by an import glob counts as used', () => {
  const sourceTexts = [
    {
      filePath: 'src/sections/Gallery.astro',
      text: "const maps = import.meta.glob('/src/assets/maps/*-map.png', { eager: true });",
    },
  ];
  expect(
    assetUsageProblems(
      ['src/assets/maps/city-map.png', 'src/assets/maps/city-ink.webp'],
      sourceTexts,
    ),
  ).toStrictEqual(['src/assets/maps/city-ink.webp is not used by the site']);
});

test('a glob with two stars reaches every folder below it', () => {
  const filePaths = [
    'src/assets/maps/city.png',
    'src/assets/maps/north/coast/city.png',
    'src/assets/maps/north/city.webp',
  ];
  const usedBy = (glob: string): ReadonlyArray<string> =>
    assetUsageProblems(filePaths, [
      { filePath: 'src/sections/Gallery.astro', text: `import.meta.glob('${glob}');` },
    ]);
  expect(usedBy('/src/assets/maps/**/*.png')).toStrictEqual([
    'src/assets/maps/north/city.webp is not used by the site',
  ]);
  expect(usedBy('/src/assets/**')).toStrictEqual([]);
});
