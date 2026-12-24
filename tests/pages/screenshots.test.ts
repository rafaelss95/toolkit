import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { PageSettings } from '#source/configuration';
import type { PicturedSite } from '#source/pages/screenshots';
import { defaultConfiguration } from '#source/configuration';
import { SharedScreenshotNameError } from '#source/errors/shared-screenshot-name-error';
import { screenshotProblems, updateScreenshots } from '#source/pages/screenshots';
import { hasSavedScreenshots } from '#source/screenshot-report';
import { FAST_FRAME_SCRIPT, fixtureBrowser, fixtureDocument } from '#tests/pages/fixture-page';
import { fixtureSite } from '#tests/pages/fixture-site';
import { writeTree } from '#tests/temporary-files';

const BODY = `<script>${FAST_FRAME_SCRIPT}</script><main><section id="fruit"><p>Grapes</p></section><section data-part="day"></section></main><script>document.querySelector("[data-part]").textContent = new Date().toISOString();</script>`;
const namedPage: PageSettings = {
  kilobyteBudgets: null,
  maximumRequestCount: null,
  name: 'Secret Grapes',
  outsideOrigins: [],
  path: '/',
};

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

test('the first pictures are saved, and a page that stays the same passes', async () => {
  const root = writeTree({});
  expect(hasSavedScreenshots(root)).toBe(false);
  const site = await picturedSite(root, 'section { height: 200px; }');
  await expect(updateScreenshots(fixtureBrowser(), site)).resolves.toEqual(
    ['desktop', 'phone', 'phone-on-its-side', 'tablet'].flatMap((screen) => [
      `tests/screenshots/${screen}/light-home-fruit.png`,
      `tests/screenshots/${screen}/light-home-day.png`,
    ]),
  );
  expect(hasSavedScreenshots(root)).toBe(true);
  await expect(screenshotProblems(fixtureBrowser(), site)).resolves.toEqual([]);
});

test('a section that changes, one that is new, and one that is gone are found', async () => {
  const root = writeTree({});
  const style =
    'section { background: white; height: 200px; } @media (prefers-color-scheme: dark) { #fruit { background: black; } }';
  await updateScreenshots(fixtureBrowser(), await picturedSite(root, style));
  for (const screen of ['phone', 'phone-on-its-side', 'tablet']) {
    rmSync(join(root, 'tests/screenshots', screen), { recursive: true });
  }
  const changed = await picturedSite(
    root,
    style.replace('white', 'pink'),
    BODY.replaceAll('day', 'today'),
  );
  const problems = await screenshotProblems(fixtureBrowser(), changed);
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
  await updateScreenshots(fixtureBrowser(), changed);
  await expect(screenshotProblems(fixtureBrowser(), changed)).resolves.toEqual([]);
});

test('a page with a name gives that name to its pictures instead of its address', async () => {
  const root = writeTree({});
  const site = await picturedSite(root, 'section { height: 200px; }');
  const saved = await updateScreenshots(fixtureBrowser(), { ...site, pages: [namedPage] });
  expect(saved).toContain('tests/screenshots/desktop/light-secret-grapes-fruit.png');
});

test('two pages that take the same name stop the pictures', async () => {
  const site = await picturedSite(writeTree({}), '');
  const pages = [namedPage, { ...namedPage, path: '/pears/' }];
  await expect(updateScreenshots(fixtureBrowser(), { ...site, pages })).rejects.toThrow(
    SharedScreenshotNameError,
  );
});

test('each page is painted again in its final place before its pictures', async () => {
  const root = writeTree({});
  const style =
    'section { animation: enter 1ms; background: white; height: 200px; } .again { background: gold; } @keyframes enter { from { opacity: 0.5; } }';
  const body = '<main><section class="again" id="fruit"></section></main>';
  await updateScreenshots(fixtureBrowser(), await picturedSite(root, style, body));
  const script =
    "let startCount = 0; document.addEventListener('animationstart', ({ target }) => { startCount += 1; target.classList.toggle('again', startCount > 1); });";
  const painted = await picturedSite(
    root,
    style,
    `<script>${script}</script>${body.replace('class="again" ', '')}`,
  );
  await expect(screenshotProblems(fixtureBrowser(), painted)).resolves.toEqual([]);
});
