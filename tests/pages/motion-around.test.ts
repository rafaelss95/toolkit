import { expect, test } from 'vitest';
import { showAround, stopStyledMotion } from '#source/pages/motion-around';
import { reachableCenter } from '#source/pages/page-point';
import { skipMotionAround } from '#source/pages/skip-motion';
import { fixturePage } from '#tests/pages/fixture-page';

const LONG_MOTION_STYLE =
  'p { transition: opacity 100s; } .faded { opacity: 0.5; } main { padding: 200vh 0; }';
const TEXTS_BODY = '<main><p id="grapes"><b>Grapes</b></p><p id="pears">Pears</p></main>';

test('a motion around the part ends at once, and one somewhere else goes on', async () => {
  const page = await fixturePage(LONG_MOTION_STYLE, TEXTS_BODY);
  await page.locator('p').evaluateAll((texts) => {
    for (const text of texts) {
      text.classList.add('faded');
    }
  });
  await skipMotionAround(await page.getByText('Grapes').elementHandle());
  const [faded, fading] = await page
    .locator('p')
    .evaluateAll((texts) => texts.map((text) => getComputedStyle(text).opacity));
  expect(faded).toBe('0.5');
  expect(fading).not.toBe('0.5');
});

test('a motion that starts over or never ends does not hang the check', async () => {
  const page = await fixturePage(
    '#pears { animation: shine 1s infinite; } @keyframes shine { to { opacity: 0; } }',
    `${TEXTS_BODY}<script>const restart = () => document.querySelector("#grapes").animate([{ opacity: 0 }], 100).addEventListener("finish", restart); restart();</script>`,
  );
  const main = await page.locator('main').elementHandle();
  await expect(skipMotionAround(main)).resolves.toBeUndefined();
});

test('a part is shown in the middle of the screen, and the motion of the styles can stop', async () => {
  const page = await fixturePage(LONG_MOTION_STYLE, TEXTS_BODY);
  const pears = await page.getByText('Pears').elementHandle();
  await expect(reachableCenter(pears)).resolves.toBeNull();
  await showAround(pears);
  await expect(reachableCenter(pears)).resolves.not.toBeNull();
  await stopStyledMotion(page);
  await expect(
    pears.evaluate((text) => {
      text.classList.add('faded');
      return getComputedStyle(text).opacity;
    }),
  ).resolves.toBe('0.5');
});

test('only a box that a visitor can scroll is scrolled to show a part', async () => {
  const page = await fixturePage(
    '.stage { height: 300px; margin-top: 200vh; overflow: hidden; } .tall { height: 900px; padding-top: 250px; } .row { display: flex; overflow: auto hidden; } p { flex: none; width: 90vw; }',
    '<main><div class="stage" data-part="stage"><div class="tall"><div class="row" data-part="row"><p>Grapes</p><p class="last">Pears</p></div></div></div></main>',
  );
  const pears = await page.getByText('Pears').elementHandle();
  await showAround(pears);
  await expect(reachableCenter(pears)).resolves.not.toBeNull();
  const offsets = await page
    .locator('[data-part="stage"], [data-part="row"]')
    .evaluateAll((boxes) => boxes.map(({ scrollLeft, scrollTop }) => [scrollLeft > 0, scrollTop]));
  expect(offsets).toStrictEqual([
    [false, 0],
    [true, 0],
  ]);
});
