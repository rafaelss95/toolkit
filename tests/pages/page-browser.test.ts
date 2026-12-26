import { expect, test } from 'vitest';
import {
  launchBrowser,
  newPage,
  PageEngine,
  PageScreen,
  PageTheme,
} from '#source/pages/page-browser';
import { sidewaysScrollProblems } from '#source/pages/sideways-scroll';
import { touchAreaProblems } from '#source/pages/touch-area';
import { emptyPage, FIXTURE_ADDRESS, realFramePage } from '#tests/pages/fixture-page';

const BADGE_COUNT = 60;
const FONT_ADDRESS = 'http://localhost/square.ttf';
const SQUARE_FONT_PATH = 'tests/fixtures/square-letter.ttf';
const TEN_LETTERS_WIDTH_IN_PIXELS = 64;

test('a page opens with the screen and the theme it is asked for', async () => {
  const browser = await launchBrowser();
  const page = await newPage(browser, {
    screen: PageScreen.PHONE_ON_ITS_SIDE,
    theme: PageTheme.DARK,
  });
  await expect(
    page.evaluate(() => [
      matchMedia('(orientation: landscape)').matches,
      matchMedia('(pointer: coarse)').matches,
      matchMedia('(prefers-color-scheme: dark)').matches,
      matchMedia('(prefers-reduced-motion: reduce)').matches,
    ]),
  ).resolves.toStrictEqual([true, true, true, true]);
  await browser.close();
});

test('a letter keeps its own width, as on a phone, instead of a whole number of pixels', async () => {
  const page = await emptyPage();
  await page.route(FONT_ADDRESS, (route) => route.fulfill({ path: SQUARE_FONT_PATH }));
  await page.route(FIXTURE_ADDRESS, (route) =>
    route.fulfill({
      body: '<!doctype html><html lang="en"><style>@font-face { font-family: Square; src: url("square.ttf") } span { font: 10px Square }</style><span>aaaaaaaaaa</span></html>',
      contentType: 'text/html',
    }),
  );
  await page.goto(FIXTURE_ADDRESS);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const box = await page.locator('span').boundingBox();
  expect(box?.width).toBeCloseTo(TEN_LETTERS_WIDTH_IN_PIXELS);
});

test('the edge of a round surface stays the same when only the letters on it change', async () => {
  const page = await realFramePage(
    'main { display: flex; flex-wrap: wrap; gap: 7.3px; } p { background: brown; border-radius: 9px; color: transparent; font-size: 9px; height: 18px; line-height: 18px; margin: 0; text-align: center; width: 18px; } [data-marked] p { color: magenta; }',
    `<main>${'<p>GR</p>'.repeat(BADGE_COUNT)}</main>`,
  );
  const before = await page.screenshot();
  await page.locator('main').evaluate((main) => {
    main.toggleAttribute('data-marked', true);
  });
  await page.screenshot();
  await page.locator('main').evaluate((main) => {
    main.toggleAttribute('data-marked', false);
  });
  const after = await page.screenshot();
  expect(after.equals(before)).toBe(true);
});

test('the checks run in the engine of Safari too', async () => {
  const browser = await launchBrowser({ engine: PageEngine.SAFARI });
  const page = await newPage(browser, { screen: PageScreen.PHONE });
  await page.setContent(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><main><button style="height: 20px" type="button">Buy grapes</button><p style="width: 500px">Grapes</p></main></html>',
  );
  await expect(touchAreaProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(
      /^"Buy grapes" answers a finger on an area \d+ pixels tall, and it needs 44$/u,
    ),
  ]);
  await expect(sidewaysScrollProblems(page)).resolves.toContain(
    'scrolls sideways by 188 pixels at 320 pixels wide',
  );
  await browser.close();
});
