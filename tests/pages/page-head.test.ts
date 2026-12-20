import type { Page } from '@playwright/test';
import { expect, test } from 'vitest';
import { isListedInSearch, pageHeadProblems } from '#source/pages/page-head';
import { emptyPage, fixturePage } from '#tests/pages/fixture-page';
import { fixtureSite } from '#tests/pages/fixture-site';

const BROKEN_ICON_PATH = '/broken.png';
const COMPLETE_HEAD =
  '<title>Grapes</title><meta name="description" content="Ripe"><meta property="og:title" content="Grapes"><meta property="og:description" content="Ripe"><meta property="og:image" content="https://grapes.example/share.jpg"><link rel="canonical" href="https://grapes.example/ripe/"><link rel="apple-touch-icon" href="/icon.png">';
const ICON_PATH = '/icon.png';
const ICON_SIDE_IN_PIXELS = 180;
const PAGE_PATH = '/ripe/';
const SHARE_PATH = '/share.jpg';
const SMALL_ICON_SIDE_IN_PIXELS = 120;

async function openHead(head: string, icon: Uint8Array): Promise<Page> {
  const siteAddress = await fixtureSite({
    [BROKEN_ICON_PATH]: { body: 'not a picture', type: 'image/png' },
    [ICON_PATH]: { body: icon, type: 'image/png' },
    [PAGE_PATH]: {
      body: `<!doctype html><html lang="en"><head>${head}</head><body></body></html>`,
      type: 'text/html',
    },
    [SHARE_PATH]: { body: 'picture', type: 'image/jpeg' },
  });
  const page = await emptyPage();
  await page.goto(new URL(PAGE_PATH, siteAddress).href);
  return page;
}

async function iconPicture(sideInPixels: number, background: string): Promise<Uint8Array> {
  const page = await fixturePage(
    `.icon { background: ${background}; height: ${String(sideInPixels)}px; width: ${String(sideInPixels)}px; }`,
    '<div class="icon"></div>',
  );
  return page.locator('.icon').screenshot({ omitBackground: true });
}

test('a complete head has no problem', async () => {
  const page = await openHead(COMPLETE_HEAD, await iconPicture(ICON_SIDE_IN_PIXELS, 'green'));
  await expect(pageHeadProblems(page)).resolves.toEqual([]);
  await expect(isListedInSearch(page)).resolves.toBe(true);
});

test('an empty head lists everything a visitor and a search engine miss', async () => {
  const page = await openHead('', await iconPicture(ICON_SIDE_IN_PIXELS, 'green'));
  await expect(pageHeadProblems(page)).resolves.toEqual([
    'has no title in its head',
    'has no description in its head',
    'has no og:description in its head',
    'has no og:image in its head',
    'has no og:title in its head',
    'must name its production address with a canonical link that ends in /ripe/',
    'has no apple-touch-icon, the picture a phone shows for a saved page',
  ]);
});

test('one right icon among others is enough', async () => {
  const page = await openHead(
    COMPLETE_HEAD.replace(
      '<link rel="apple-touch-icon"',
      '<link rel="apple-touch-icon" href="/missing.png"><link rel="apple-touch-icon" href="/broken.png"><link rel="apple-touch-icon" href="https://grapes.example/icon.png"><link rel="icon apple-touch-icon"',
    ),
    await iconPicture(ICON_SIDE_IN_PIXELS, 'green'),
  );
  await expect(pageHeadProblems(page)).resolves.toEqual([]);
});

test('a page out of the search only needs its icon', async () => {
  const page = await openHead(
    '<meta name="robots" content="noindex"><link rel="apple-touch-icon" href="/missing.png">',
    await iconPicture(ICON_SIDE_IN_PIXELS, 'green'),
  );
  await expect(isListedInSearch(page)).resolves.toBe(false);
  await expect(pageHeadProblems(page)).resolves.toEqual([
    'needs an apple-touch-icon of 180 by 180 pixels without transparency',
  ]);
});

test('an icon of another size or with transparency, and a lost picture, are found', async () => {
  const expected = ['needs an apple-touch-icon of 180 by 180 pixels without transparency'];
  const small = await openHead(
    COMPLETE_HEAD,
    await iconPicture(SMALL_ICON_SIDE_IN_PIXELS, 'green'),
  );
  await expect(pageHeadProblems(small)).resolves.toEqual(expected);
  const clear = await openHead(
    COMPLETE_HEAD,
    await iconPicture(ICON_SIDE_IN_PIXELS, 'rgb(0 128 0 / 0.5)'),
  );
  await expect(pageHeadProblems(clear)).resolves.toEqual(expected);
  const lost = await openHead(
    COMPLETE_HEAD.replace('share.jpg', 'lost.jpg').replace('example/ripe/', 'example/'),
    await iconPicture(ICON_SIDE_IN_PIXELS, 'green'),
  );
  await expect(pageHeadProblems(lost)).resolves.toEqual([
    'must name its production address with a canonical link that ends in /ripe/',
    'shares the image /lost.jpg, which the site does not have',
  ]);
  const relative = await openHead(
    COMPLETE_HEAD.replace('https://grapes.example/share.jpg', '/share.jpg'),
    await iconPicture(ICON_SIDE_IN_PIXELS, 'green'),
  );
  await expect(pageHeadProblems(relative)).resolves.toEqual([
    'shares the image /share.jpg, which needs the whole address',
  ]);
});
