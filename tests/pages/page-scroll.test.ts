import type { Page } from '@playwright/test';
import { expect, test } from 'vitest';
import { EndlessPageError } from '#source/errors/endless-page-error';
import { settle, visitEveryScreen } from '#source/pages/page-scroll';
import { realFramePage } from '#tests/pages/fixture-page';

const BUSY_FRAME_COUNT = 30;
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
  const single = await realFramePage('', '<main><p>Grapes</p></main>');
  await expect(visitCount(single)).resolves.toBe(1);
  const tall = await realFramePage(
    'main { overflow-y: auto; } .space { height: 250vh; }',
    TALL_BODY,
  );
  await expect(visitCount(tall)).resolves.toBe(TALL_PAGE_SCREEN_COUNT);
});

test('a page that never ends stops the check with an error', async () => {
  const page = await realFramePage('.space { height: 400vh; }', TALL_BODY);
  await page.evaluate(() => {
    document.addEventListener('scroll', () => {
      document.querySelector('main')?.insertAdjacentHTML('beforeend', '<div class="space"></div>');
    });
  });
  await expect(visitCount(page)).rejects.toThrow(EndlessPageError);
});

test('a motion that ends is waited for, and one that starts over does not hang the check', async () => {
  const page = await realFramePage(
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

test('a part that says it is busy is waited for', async () => {
  const page = await realFramePage(
    '',
    `<main><p aria-busy="true">Loading</p></main><script>let frameCount = 0; const step = () => { frameCount += 1; if (frameCount === ${String(BUSY_FRAME_COUNT)}) { document.querySelector('main').textContent = 'Grapes'; } else { requestAnimationFrame(step); } }; requestAnimationFrame(step);</script>`,
  );
  await settle(page);
  await expect(page.locator('main').textContent()).resolves.toBe('Grapes');
});
