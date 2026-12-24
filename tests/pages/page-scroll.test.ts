import type { Page } from '@playwright/test';
import { expect, test } from 'vitest';
import { EndlessPageError } from '#source/errors/endless-page-error';
import { settle, visitEveryScreen } from '#source/pages/page-scroll';
import { fixturePage } from '#tests/pages/fixture-page';

const TALL_PAGE_SCREEN_COUNT = 3;
const TALL_BODY = '<main><div class="space"></div></main>';

async function visitCount(page: Page): Promise<number> {
  let count = 0;
  await visitEveryScreen(page, () => {
    count += 1;
    return Promise.resolve();
  });
  return count;
}

test('every screen is visited, also when the box around the page cannot scroll', async () => {
  const single = await fixturePage('', '<main><p>Grapes</p></main>');
  await expect(visitCount(single)).resolves.toBe(1);
  const tall = await fixturePage('main { overflow-y: auto; } .space { height: 250vh; }', TALL_BODY);
  await expect(visitCount(tall)).resolves.toBe(TALL_PAGE_SCREEN_COUNT);
});

test('a page that never ends stops the check with an error', async () => {
  const page = await fixturePage('.space { height: 400vh; }', TALL_BODY);
  await page.evaluate(() => {
    document.addEventListener('scroll', () => {
      document.querySelector('main')?.insertAdjacentHTML('beforeend', '<div class="space"></div>');
    });
  });
  await expect(visitCount(page)).rejects.toThrow(EndlessPageError);
});

test('a motion that ends is waited for, and one that starts over does not hang the check', async () => {
  const page = await fixturePage(
    'p { transition: opacity 0.2s; } .faded { opacity: 0.5; }',
    '<main><p>Grapes</p></main>',
  );
  await page.evaluate(() => {
    document.querySelector('p')?.classList.add('faded');
  });
  await settle(page);
  await expect(page.locator('p').evaluate((text) => getComputedStyle(text).opacity)).resolves.toBe(
    '0.5',
  );
  await page.evaluate(() => {
    const restart = (): void => {
      const motion = document.querySelector('p')?.animate([{ opacity: 0 }], 1);
      motion?.addEventListener('finish', restart);
    };
    restart();
  });
  await expect(settle(page)).resolves.toBeUndefined();
});

test('a control is still while something far from it moves, and not while its parent moves', async () => {
  const page = await fixturePage(
    'aside { left: 0; position: fixed; top: 400px; }',
    '<main><p><button type="button">Buy</button></p><aside>Snow</aside></main>',
  );
  await page.evaluate(() => {
    document.querySelector('aside')?.animate([{ opacity: 0 }], { duration: 60_000, id: 'far' });
    document.querySelector('p')?.animate([{ translate: '0 20px' }], { duration: 200, id: 'near' });
  });
  await settle(page, 'button');
  await expect(page.evaluate(() => document.getAnimations().map(({ id }) => id))).resolves.toEqual([
    'far',
  ]);
});

test('a control that something covers waits for it to leave', async () => {
  const page = await fixturePage(
    'aside { height: 100px; left: 0; position: fixed; top: 0; width: 100px; }',
    '<main><button type="button">Buy</button><aside></aside></main>',
  );
  await page.evaluate(() => {
    document.querySelector('aside')?.animate([{ translate: '0 200px' }], { duration: 200 });
  });
  await settle(page, 'button');
  await expect(page.evaluate(() => document.getAnimations().length)).resolves.toBe(0);
});
