import { expect, test } from 'vitest';
import { SCROLLER_SELECTOR } from '#source/pages/page-scroll';
import { passEveryScreen, skipMotion } from '#source/pages/skip-motion';
import { realFramePage } from '#tests/pages/fixture-page';

test('a motion that ends is brought to its end, and one that starts over goes on', async () => {
  const page = await realFramePage(
    'p { transition: opacity 90s; } .faded { opacity: 0.5; } i { animation: turn 90s infinite; } @keyframes turn { to { rotate: 1turn; } }',
    '<main><p>Grapes <i>Pears</i></p></main>',
    { hasReducedMotion: false },
  );
  await page.evaluate(() => {
    document.querySelector('p')?.classList.add('faded');
  });
  await skipMotion(page);
  await expect(page.locator('p').evaluate((text) => getComputedStyle(text).opacity)).resolves.toBe(
    '0.5',
  );
  await expect(
    page.evaluate(() => document.getAnimations().map(({ playState }) => playState)),
  ).resolves.toStrictEqual(['running']);
});

test('every screen is passed until the box that scrolls is at its end', async () => {
  const page = await realFramePage(
    'main { height: 100vh; overflow-y: auto; } .space { height: 250vh; }',
    '<main><div class="space"></div></main>',
  );
  await passEveryScreen(page);
  const scroller = page.locator(SCROLLER_SELECTOR);
  await expect(scroller.evaluate(({ localName }) => localName)).resolves.toBe('main');
  await expect(
    scroller.evaluate(
      ({ clientHeight, scrollHeight, scrollTop }) => scrollHeight - clientHeight - scrollTop,
    ),
  ).resolves.toBe(0);
});
