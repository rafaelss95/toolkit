import type { Page } from '@playwright/test';
import { expect, test } from 'vitest';
import { hoverStillnessProblems } from '#source/pages/hover-stillness';
import { realFramePage } from '#tests/pages/fixture-page';

const LIFT_STYLE =
  'main { padding: 80px; } .card { height: 100px; position: relative; transition: translate 0.2s; width: 200px; } .card:hover { translate: 0 -8px; }';
const LONG_MOTION_IN_MILLISECONDS = 100_000;
const ROW_STYLE =
  'main { display: flex; gap: 8px; padding: 80px; } button { border: 0; height: 40px; overflow: hidden; padding: 0; width: 60px; }';

function movingPage(style: string, body: string): Promise<Page> {
  return realFramePage(style, body, { hasReducedMotion: false });
}

test('a card that lifts away from a pointer on its edge is found', async () => {
  const page = await movingPage(LIFT_STYLE, '<main><p class="card">Grapes</p></main>');
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([
    'p.card "Grapes" slides out from under a pointer on its edge (bottom) and flickers, keep that room with a pseudo-element while it is hovered',
  ]);
});

test('a card that shrinks on hover loses the pointer on every edge', async () => {
  const page = await movingPage(
    `${LIFT_STYLE} .card:hover { scale: 0.9; translate: none; }`,
    '<main><p class="card">Grapes</p></main>',
  );
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([
    'p.card "Grapes" slides out from under a pointer on its edge (bottom, left, right, top) and flickers, keep that room with a pseudo-element while it is hovered',
  ]);
});

test('a card that keeps its room, one that grows, and one that only changes color pass', async () => {
  const page = await movingPage(
    `${LIFT_STYLE} .roomy:hover::before { content: ""; height: 10px; inset: 100% 0 auto; position: absolute; } .large:hover { scale: 1.1; translate: none; } .calm:hover { background: gold; translate: none; }`,
    '<main><p class="card roomy">Grapes</p><p class="card large">Pears</p><p class="card calm">Plums</p></main>',
  );
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([]);
});

test('a part carried by its card is judged by its own movement', async () => {
  const carriedStyle = `${LIFT_STYLE} .card:hover::before { content: ""; height: 10px; inset: 100% 0 auto; position: absolute; } .picture { border: 0; display: block; height: 80px; padding: 0; width: 200px; } .picture:hover { --zoom: 1.1; }`;
  const body = '<main><div class="card"><button class="picture">Grapes</button></div></main>';
  const carried = await movingPage(carriedStyle, body);
  await expect(hoverStillnessProblems(carried)).resolves.toStrictEqual([]);
  const moving = await movingPage(`${carriedStyle} .picture:hover { translate: 0 -4px; }`, body);
  await expect(hoverStillnessProblems(moving)).resolves.toStrictEqual([
    'button.picture "Grapes" slides out from under a pointer on its edge (bottom) and flickers, keep that room with a pseudo-element while it is hovered',
  ]);
});

test('a part with another outline is tested on the edge that the pointer meets', async () => {
  const page = await movingPage(
    `${LIFT_STYLE} .round { clip-path: circle(20px at 100px 50px); }`,
    '<main><p class="card round">Grapes</p></main>',
  );
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([
    'p.card.round "Grapes" slides out from under a pointer on its edge (bottom, left, right) and flickers, keep that room with a pseudo-element while it is hovered',
  ]);
});

test('a control that pushes the texts and the controls beside it is found', async () => {
  const page = await movingPage(
    `${ROW_STYLE} .wide:hover { width: 120px; }`,
    '<main><button class="wide">Order</button><button>Share</button><h2>Grapes</h2></main>',
  );
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([
    'button.wide "Order" moves "Share" and 1 more while it is hovered, grow it with clip-path, scale, or translate',
  ]);
});

test('a link that pushes the rest of its sentence is found', async () => {
  const page = await movingPage(
    'main { padding: 80px; } a:hover { padding: 0 10px; }',
    '<main><p>Read about <a href="/grapes">grapes</a> first.</p></main>',
  );
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([
    'a "grapes" moves "first." while it is hovered, grow it with clip-path, scale, or translate',
  ]);
});

test('a floating control that is laid out again is found, and one that uncovers itself passes', async () => {
  const page = await movingPage(
    `${ROW_STYLE} .float { left: 20px; position: fixed; top: 20px; } .resized:hover { width: 160px; } .uncovered { clip-path: inset(0 100px 0 0); top: 80px; width: 160px; } .uncovered:hover { clip-path: none; } .nudged { top: 140px; } .nudged:hover { width: 62px; }`,
    '<main><button class="float resized">Order</button><button class="float uncovered">Chat</button><button class="float nudged">Back</button><h2>Grapes</h2></main>',
  );
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([
    'button.float.resized "Order" goes from 60x40 to 160x40 pixels while it is hovered and lays its content out again, give it the larger size and hide the rest with clip-path',
  ]);
});

test('a tooltip, a floating panel, an arrow, and a card behind a floating control push nothing', async () => {
  const page = await movingPage(
    `${LIFT_STYLE} .card:hover::before { content: ""; height: 10px; inset: 100% 0 auto; position: absolute; } .hint { opacity: 0; position: absolute; top: 40px; } .menu { position: relative; } .menu:hover .hint { opacity: 1; top: 50px; } .chat { height: 20px; left: 100px; position: fixed; top: 100px; } .chat:hover { --shape: 1; } .arrow { display: inline-block; } .more:hover + .arrow { translate: 4px; }`,
    '<main><p class="card">Grapes</p><div class="menu">Menu<span class="hint">All the fruits</span></div><button class="chat">Chat</button><a class="more" href="/">More</a><i class="arrow">to</i></main>',
  );
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([]);
});

test('a text that moves by itself is not pushed by a hover', async () => {
  const page = await movingPage(
    `${ROW_STYLE} .calm:hover { --zoom: 1.1; }`,
    '<main><button class="calm">Order</button><p class="news" style="position: absolute">News</p></main>',
  );
  await page.evaluate(() => {
    let leftInPixels = 0;
    const step = (): void => {
      leftInPixels += 1;
      document
        .querySelector<HTMLElement>('.news')
        ?.style.setProperty('left', `${String(leftInPixels)}px`);
      requestAnimationFrame(step);
    };
    step();
  });
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([]);
});

test('a control that shows only after the page scrolls is tested there', async () => {
  const page = await movingPage(
    `${LIFT_STYLE} main { height: 300vh; } .late { left: 20px; position: fixed; top: 100px; } .late[hidden] { display: none; }`,
    '<main><p>Grapes</p><button class="card late" hidden>Top</button></main>',
  );
  await page.evaluate(() => {
    document.addEventListener('scroll', () => {
      document.querySelector('.late')?.toggleAttribute('hidden', scrollY === 0);
    });
  });
  await expect(hoverStillnessProblems(page)).resolves.toStrictEqual([
    'button.card.late "Top" slides out from under a pointer on its edge (bottom) and flickers, keep that room with a pseudo-element while it is hovered',
  ]);
});

test('one part stands for its look, and a covered or hidden one is left out', async () => {
  const page = await movingPage(
    `${LIFT_STYLE} .gone { opacity: 0; }`,
    '<main><p class="card">Grapes</p><p class="card">Pears</p><p class="card gone">Plums</p></main>',
  );
  await expect(hoverStillnessProblems(page)).resolves.toHaveLength(1);
  const covered = await movingPage(
    `${LIFT_STYLE} .cover { inset: 0; position: fixed; }`,
    '<main><p class="card">Grapes</p><div class="cover"></div></main>',
  );
  await expect(hoverStillnessProblems(covered)).resolves.toStrictEqual([]);
});

test('a long motion somewhere else does not hold the check', async () => {
  const page = await movingPage(LIFT_STYLE, '<main><p class="card">Grapes</p><b>Pears</b></main>');
  await page.evaluate((durationInMilliseconds) => {
    document.addEventListener('mousemove', () => {
      document.querySelector('b')?.animate([{ rotate: '9deg' }], durationInMilliseconds);
    });
  }, LONG_MOTION_IN_MILLISECONDS);
  await expect(hoverStillnessProblems(page)).resolves.toHaveLength(1);
});
