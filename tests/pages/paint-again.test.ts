import type { Page } from '@playwright/test';
import { expect, test } from 'vitest';
import { settle } from '#source/pages/page-scroll';
import { paintAgain } from '#source/pages/paint-again';
import { fixtureBrowser, realFramePage } from '#tests/pages/fixture-page';

const BODY =
  '<main><input autofocus aria-label="Fruit"><p>Grapes</p><p class="shown">Pears</p></main>';
const STYLE =
  'p { animation: enter 1ms; transition: all 1ms; } .shown { visibility: visible; } @keyframes enter { from { opacity: 0.5; } }';

async function paintCount(page: Page, visit: () => Promise<void>): Promise<number> {
  await fixtureBrowser().startTracing(page, { categories: ['devtools.timeline'] });
  await visit();
  const trace = await fixtureBrowser().stopTracing();
  return trace.toString().split('"name":"Paint"').length - 1;
}

test('every text is painted again, and a still page is not', async () => {
  const page = await realFramePage(STYLE, '<main><p>Grapes</p></main>');
  await page.screenshot();
  await expect(paintCount(page, () => settle(page))).resolves.toBe(0);
  await expect(paintCount(page, () => paintAgain(page))).resolves.toBeGreaterThan(0);
});

test('the focus, the animations, the transitions, and the looks stay as they are', async () => {
  const page = await realFramePage(STYLE, BODY);
  await page.evaluate(() => {
    for (const type of ['animationstart', 'blur', 'focus', 'transitionrun']) {
      document.addEventListener(
        type,
        () => {
          document.title = type;
        },
        true,
      );
    }
  });
  const before = await page.screenshot();
  await paintAgain(page);
  await expect(page.title()).resolves.toBe('Fixture');
  await expect(page.locator('input').evaluate((field) => field.matches(':focus'))).resolves.toBe(
    true,
  );
  const after = await page.screenshot();
  expect(after.equals(before)).toBe(true);
});
