import { expect, test } from 'vitest';
import { showAround, skipMotionAround } from '#source/pages/motion-around';
import { reachableCenter } from '#source/pages/page-point';
import { fixturePage } from '#tests/pages/fixture-page';

const LONG_MOTION_STYLE =
  'p { transition: opacity 100s; } .faded { opacity: 0.5; } main { padding: 200vh 0; }';
const TEXTS_BODY = '<main><p id="grapes"><b>Grapes</b></p><p id="pears">Pears</p></main>';

test('a motion around the part ends at once, and one somewhere else goes on', async () => {
  const page = await fixturePage(LONG_MOTION_STYLE, TEXTS_BODY);
  await page.evaluate(() => {
    for (const text of document.querySelectorAll('p')) {
      text.classList.add('faded');
    }
  });
  await skipMotionAround(page, '#grapes b');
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
  await expect(skipMotionAround(page, 'main')).resolves.toBeUndefined();
});

test('a part is shown in the middle of the screen', async () => {
  const page = await fixturePage(LONG_MOTION_STYLE, TEXTS_BODY);
  await expect(reachableCenter(page.locator('#pears'))).resolves.toBeNull();
  await showAround(page, '#pears');
  await expect(reachableCenter(page.locator('#pears'))).resolves.not.toBeNull();
});
