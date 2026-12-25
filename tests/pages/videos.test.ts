import { expect, test } from 'vitest';
import { settle } from '#source/pages/page-scroll';
import { earlyVideoProblems, videoMotionProblems } from '#source/pages/videos';
import { emptyPage, fixtureDocument } from '#tests/pages/fixture-page';
import { fixtureSite } from '#tests/pages/fixture-site';
import { purpleVideo } from '#tests/pages/fixture-video';

const VIDEO_TYPE = 'video/webm';
const STYLE = 'video { display: block; height: 100px; } .gap { height: 3000px; }';

async function openedPage(body: string, hasReducedMotion: boolean): ReturnType<typeof emptyPage> {
  const address = await fixtureSite({
    '/': { body: fixtureDocument(STYLE, `<main>${body}</main>`), type: 'text/html' },
    '/harvest.webm': { body: purpleVideo, type: VIDEO_TYPE },
    '/valley.webm': { body: purpleVideo, type: VIDEO_TYPE },
  });
  const page = await emptyPage({ hasReducedMotion });
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
  return page;
}

test('a video that downloads before the visitor reaches it is found', async () => {
  const page = await openedPage(
    '<video muted preload="auto" src="/harvest.webm"></video><div class="gap"></div><video muted preload="auto" src="/valley.webm"></video><video muted preload="none" src="/harvest.webm"></video><video></video>',
    false,
  );
  await expect(earlyVideoProblems(page)).resolves.toStrictEqual([
    'downloads /valley.webm before the visitor reaches it, give the video preload="none" and start it when it shows',
  ]);
});

test('a video that plays by itself with reduced motion is found', async () => {
  const body =
    '<video muted preload="none" src="/harvest.webm"></video><div class="gap"></div><video autoplay loop muted src="/valley.webm"></video>';
  const page = await openedPage(body, true);
  await expect(videoMotionProblems(page)).resolves.toStrictEqual([
    'plays /valley.webm with reduced motion on, wait for the visitor to press play',
  ]);
});

test('a video that stops by itself with reduced motion passes', async () => {
  const page = await openedPage(
    '<video autoplay loop muted src="/harvest.webm"></video><script>const video = document.querySelector("video"); video.addEventListener("playing", () => { video.pause(); video.dataset.stopped = ""; });</script>',
    true,
  );
  await page.waitForSelector('[data-stopped]');
  await expect(videoMotionProblems(page)).resolves.toStrictEqual([]);
});
