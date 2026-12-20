import { expect, test } from 'vitest';
import { pagePictures } from '#source/pages/page-pictures';
import { fixturePage } from '#tests/pages/fixture-page';

const WIDTH_OFFSET_IN_BYTES = 16;
const HEIGHT_OFFSET_IN_BYTES = 20;

function pictureSize(image: Buffer): string {
  return `${String(image.readUInt32BE(WIDTH_OFFSET_IN_BYTES))}x${String(image.readUInt32BE(HEIGHT_OFFSET_IN_BYTES))}`;
}

test('every section of a page has a picture of its own, and a tall one has more', async () => {
  const page = await fixturePage(
    'section { height: 300px; } .menu { height: 1200px; scroll-margin-top: 50px; } .gone { display: none; }',
    '<main><section data-part="Hero Area"></section><section class="menu card"></section><section class="gone" id="gone"></section><section></section><section class="menu"></section></main>',
  );
  const pictures = await pagePictures(page);
  expect(pictures.map(({ image, name }) => `${name} ${pictureSize(image)}`)).toEqual([
    'hero-area 1440x300',
    'menu 1440x850',
    'menu-2 1440x570',
    'section-4 1440x300',
    'menu-copy-2 1440x850',
    'menu-copy-2-2 1440x900',
  ]);
});

test('a page without sections has a picture of each screen', async () => {
  const page = await fixturePage('p { margin: 0; height: 1500px; }', '<main><p>Grapes</p></main>');
  const pictures = await pagePictures(page);
  expect(pictures.map(({ name }) => name)).toEqual(['screen-1', 'screen-2']);
});
