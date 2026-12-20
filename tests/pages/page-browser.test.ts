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
  ).resolves.toEqual([true, true, true, true]);
  await browser.close();
});

test('the checks run in the engine of Safari too', async () => {
  const browser = await launchBrowser(PageEngine.SAFARI);
  const page = await newPage(browser, { screen: PageScreen.PHONE });
  await page.setContent(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><main><button style="height: 20px" type="button">Buy grapes</button><p style="width: 500px">Grapes</p></main></html>',
  );
  await expect(touchAreaProblems(page)).resolves.toEqual([
    expect.stringMatching(
      /^"Buy grapes" answers a finger on an area \d+ pixels tall, and it needs 44$/u,
    ),
  ]);
  await expect(sidewaysScrollProblems(page)).resolves.toContain(
    'scrolls sideways by 188 pixels at 320 pixels wide',
  );
  await browser.close();
});
