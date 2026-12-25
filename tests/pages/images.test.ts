import { expect, test } from 'vitest';
import { hiddenImageProblems, imageSharpnessProblems } from '#source/pages/images';
import { settle } from '#source/pages/page-scroll';
import { solidImage } from '#tests/pages/fixture-image';
import { emptyPage, fixtureDocument } from '#tests/pages/fixture-page';
import { fixtureSite } from '#tests/pages/fixture-site';

const PICTURE_TYPE = 'image/png';
const PHONE_DENSITY_NUMBER = 3;
const picture = solidImage({ colorBytes: '78285a', heightInPixels: 100, widthInPixels: 200 });

async function openedPage(
  style: string,
  body: string,
  densityNumber = 1,
): ReturnType<typeof emptyPage> {
  const address = await fixtureSite({
    '/': { body: fixtureDocument(style, body), type: 'text/html' },
    '/drawing.svg': {
      body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" />',
      type: 'image/svg+xml',
    },
    '/figs.png': { body: picture, type: PICTURE_TYPE },
    '/grapes.png': { body: picture, type: PICTURE_TYPE },
    '/kiwis.png': { body: picture, type: PICTURE_TYPE },
    '/pears.png': { body: picture, type: PICTURE_TYPE },
    '/plums.png': { body: picture, type: PICTURE_TYPE },
  });
  const page = await emptyPage({ densityNumber });
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
  return page;
}

test('an image that the first load downloads and hides is found', async () => {
  const page = await openedPage(
    '.hidden { display: none; }',
    '<main><img alt="" src="/grapes.png"><div class="hidden"><img alt="" src="/grapes.png"><img alt="" src="/pears.png"><img alt="" loading="lazy" src="/plums.png"><img alt="" src="data:,"></div></main>',
  );
  await expect(hiddenImageProblems(page)).resolves.toStrictEqual([
    'downloads /pears.png in the first load and hides it, give it loading="lazy" or a source for the screens that show it',
  ]);
});

test('an image with fewer than two pixels for each one it shows is blurry', async () => {
  const page = await openedPage(
    'img { display: block; } .small { width: 100px; } .large { width: 160px; } .padded { box-sizing: border-box; padding: 10px; width: 120px; } .cover { height: 100px; object-fit: cover; width: 50px; } .contain { height: 100px; object-fit: contain; width: 50px; } .down { height: 400px; object-fit: scale-down; width: 400px; } .own { height: 100px; object-fit: none; width: 50px; } .hidden { display: none; }',
    '<main><img alt="" class="small" src="/gone.png"><img alt="" class="down" sizes="60px" srcset="/figs.png 200w"><img alt="" class="own" src="/kiwis.png"><img alt="" class="small" src="/grapes.png"><img alt="" class="padded" src="/grapes.png"><img alt="" class="contain" src="/grapes.png"><img alt="" class="large" src="/pears.png"><img alt="" class="cover" src="/plums.png"><img alt="" class="large" src="/drawing.svg"><img alt="" class="hidden" src="/pears.png"></main>',
    PHONE_DENSITY_NUMBER,
  );
  await expect(imageSharpnessProblems(page)).resolves.toStrictEqual([
    'shows /kiwis.png 50 pixels wide with 1.0 of its pixels in each, and a phone needs 2 to look sharp',
    'shows /pears.png 160 pixels wide with 1.3 of its pixels in each, and a phone needs 2 to look sharp',
    'shows /plums.png 50 pixels wide with 1.0 of its pixels in each, and a phone needs 2 to look sharp',
  ]);
});
