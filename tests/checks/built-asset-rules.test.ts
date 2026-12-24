import { expect, test } from 'vitest';
import { isBuiltImageAsset, unshownAssetProblems } from '#source/checks/built-asset-rules';

const builtTexts = [
  '<img src="/_astro/sandcastle.Bx1_Yz2.webp" alt="">',
  'const map = "/_astro/badges-map.Bv8IeuL_.png";',
  '.face { background: url("data:image/webp;base64,c21pbGU="); }',
] as const;

function readBase64(assetPath: string): string {
  return Buffer.from(assetPath.includes('smile') ? 'smile' : 'other').toString('base64');
}

test('an image counts as shown when a built page or script links any build of it', () => {
  expect(
    unshownAssetProblems(
      ['src/assets/pages/sandcastle.webp', 'src/assets/maps/badges-map.png'],
      builtTexts,
      readBase64,
    ),
  ).toEqual([]);
});

test('a small image counts as shown when the build writes it inside a style', () => {
  expect(
    unshownAssetProblems(
      ['src/assets/faces/frown.webp', 'src/assets/faces/smile.webp'],
      builtTexts,
      readBase64,
    ),
  ).toEqual(['src/assets/faces/frown.webp is imported but no built page shows it']);
});

test('an image that only reaches the build folder is reported', () => {
  expect(
    unshownAssetProblems(
      ['src/assets/pages/eagle.webp', 'src/assets/pages/sandcastle-color.webp'],
      builtTexts,
      readBase64,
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
