import { expect, test } from 'vitest';
import { isBuiltImageAsset, unshownAssetProblems } from '#source/checks/built-asset-rules';

const builtTexts = [
  '<img src="/_astro/sandcastle.Bx1_Yz2.webp" alt="">',
  'const map = "/_astro/badges-map.Bv8IeuL_.png";',
] as const;

test('an image counts as shown when a built page or script links any build of it', () => {
  expect(
    unshownAssetProblems(
      ['src/assets/pages/sandcastle.webp', 'src/assets/maps/badges-map.png'],
      builtTexts,
    ),
  ).toEqual([]);
});

test('an image that only reaches the build folder is reported', () => {
  expect(
    unshownAssetProblems(
      ['src/assets/pages/eagle.webp', 'src/assets/pages/sandcastle-color.webp'],
      builtTexts,
    ),
  ).toEqual([
    'src/assets/pages/eagle.webp is imported but no built page shows it',
    'src/assets/pages/sandcastle-color.webp is imported but no built page shows it',
  ]);
});

test('only images in src/assets are checked', () => {
  expect(isBuiltImageAsset('src/assets/page-images.ts')).toBe(false);
  expect(isBuiltImageAsset('public/share-image.jpg')).toBe(false);
  expect(isBuiltImageAsset('src/assets/videos/family-coloring-poster.jpg')).toBe(true);
});
