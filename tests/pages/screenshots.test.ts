import type { Browser } from '@playwright/test';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { PicturedSite } from '#source/pages/screenshots';
import { defaultConfiguration } from '#source/configuration';
import { launchBrowser } from '#source/pages/page-browser';
import {
  hasSavedScreenshots,
  screenshotProblems,
  updateScreenshots,
} from '#source/pages/screenshots';
import { fixtureDocument } from '#tests/pages/fixture-page';
import { fixtureSite } from '#tests/pages/fixture-site';
import { writeTree } from '#tests/temporary-files';

const BODY =
  '<main><section id="fruit"><p>Grapes</p></section><section data-part="day"></section></main><script>document.querySelector("[data-part]").textContent = new Date().toISOString();</script>';
const browsers: Browser[] = [];

beforeAll(async () => {
  browsers.push(await launchBrowser());
});

afterAll(async () => {
  await Promise.all(browsers.splice(0).map((browser) => browser.close()));
});

async function picturedSite(root: string, style: string, body = BODY): Promise<PicturedSite> {
  return {
    pages: defaultConfiguration().pages,
    root,
    siteAddress: await fixtureSite({
      '/': { body: fixtureDocument(style, body), type: 'text/html' },
    }),
    time: '2026-01-15T12:00:00Z',
  };
}

function sharedBrowser(): Browser {
  const [browser] = browsers;
  if (browser == null) {
    throw new Error('Missing the browser of the screenshots');
  }
  return browser;
}

test('the first pictures are saved once, and a page that stays the same passes', async () => {
  const root = writeTree({});
  expect(hasSavedScreenshots(root)).toBe(false);
  const site = await picturedSite(root, 'section { height: 200px; }');
  await expect(updateScreenshots(sharedBrowser(), site)).resolves.toEqual(
    ['desktop', 'phone', 'phone-on-its-side', 'tablet'].flatMap((screen) => [
      `tests/screenshots/${screen}/light-home-fruit.png`,
      `tests/screenshots/${screen}/light-home-day.png`,
    ]),
  );
  expect(hasSavedScreenshots(root)).toBe(true);
  await expect(updateScreenshots(sharedBrowser(), site)).resolves.toEqual([]);
  await expect(screenshotProblems(sharedBrowser(), site)).resolves.toEqual([]);
});

test('a section that changes, one that is new, and one that is gone are found', async () => {
  const root = writeTree({});
  const style =
    'section { background: white; height: 200px; } @media (prefers-color-scheme: dark) { #fruit { background: black; } }';
  await updateScreenshots(sharedBrowser(), await picturedSite(root, style));
  for (const screen of ['phone', 'phone-on-its-side', 'tablet']) {
    rmSync(join(root, 'tests/screenshots', screen), { recursive: true });
  }
  const changed = await picturedSite(
    root,
    style.replace('white', 'pink'),
    BODY.replaceAll('day', 'today'),
  );
  const problems = await screenshotProblems(sharedBrowser(), changed);
  const hint = 'run toolkit screenshots --update when the change is intended';
  expect(problems.filter((problem) => problem.startsWith('tests/screenshots/desktop/'))).toEqual([
    expect.stringMatching(
      /light-home-fruit\.png changes in \d+ pixels, look at it in test-results/u,
    ),
    `tests/screenshots/desktop/light-home-today.png is not saved yet, ${hint}`,
    `tests/screenshots/desktop/light-home-day.png shows a section that is gone, ${hint}`,
  ]);
  expect(problems).toContain(
    `tests/screenshots/phone/light-home-fruit.png is not saved yet, ${hint}`,
  );
  const reportPath = join(root, 'test-results/screenshots/desktop');
  expect(existsSync(join(reportPath, 'light-home-fruit.png'))).toBe(true);
  expect(existsSync(join(reportPath, 'light-home-fruit-difference.png'))).toBe(true);
  await updateScreenshots(sharedBrowser(), changed);
  await expect(screenshotProblems(sharedBrowser(), changed)).resolves.toEqual([]);
});
