import { expect, test } from 'vitest';
import { unshownAssetProblems } from '#source/checks/built-asset-rules';

const builtTexts = [
  '<img src="/_astro/sandcastle.Bx1_Yz2.webp" alt="">',
  'const map = "/_astro/badges-map.Bv8IeuL_.png";',
  '.face { background: url("data:image/webp;base64,c21pbGU="); }',
  `<img src="data:image/svg+xml,%3csvg%20viewBox='0%200%2010%2010'%3e%3cpath%20fill='%23fff'%20d='M0%200h10'/%3e%3c/svg%3e" alt="">`,
] as const;
const assets = new Map([
  ['src/assets/faces/smile.webp', 'smile'],
  [
    'src/assets/wave.svg',
    '<svg viewBox="0 0 10 10">\n  <path fill="#fff"\n    d="M0 0h10"/>\n</svg>\n',
  ],
]);

function readAsset(assetPath: string): Buffer {
  return Buffer.from(assets.get(assetPath) ?? 'other');
}

test('an image counts as shown when a built page or script links any build of it', () => {
  expect(
    unshownAssetProblems(
      ['src/assets/pages/sandcastle.webp', 'src/assets/maps/badges-map.png'],
      builtTexts,
      readAsset,
    ),
  ).toStrictEqual([]);
});

test('a small image counts as shown when the build writes it inside a style', () => {
  expect(
    unshownAssetProblems(
      ['src/assets/faces/frown.webp', 'src/assets/faces/smile.webp'],
      builtTexts,
      readAsset,
    ),
  ).toStrictEqual(['src/assets/faces/frown.webp is imported but no built page shows it']);
});

test('a small drawing counts as shown when the build writes it as text', () => {
  expect(
    unshownAssetProblems(['src/assets/wave.svg', 'src/assets/sea.svg'], builtTexts, readAsset),
  ).toStrictEqual(['src/assets/sea.svg is imported but no built page shows it']);
});

test('an image that only reaches the build folder is reported', () => {
  expect(
    unshownAssetProblems(
      ['src/assets/pages/eagle.webp', 'src/assets/pages/sandcastle-color.webp'],
      builtTexts,
      readAsset,
    ),
  ).toStrictEqual([
    'src/assets/pages/eagle.webp is imported but no built page shows it',
    'src/assets/pages/sandcastle-color.webp is imported but no built page shows it',
  ]);
});

test('only images in src/assets are checked', () => {
  expect(
    unshownAssetProblems(
      ['src/assets/page-images.ts', 'public/share-image.jpg'],
      builtTexts,
      readAsset,
    ),
  ).toStrictEqual([]);
});
