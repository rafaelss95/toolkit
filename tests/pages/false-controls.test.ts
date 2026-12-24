import type { Page } from '@playwright/test';
import { expect, test } from 'vitest';
import { falseControlProblems } from '#source/pages/false-controls';
import { fixturePage } from '#tests/pages/fixture-page';

const PRESS_STYLE =
  'main { padding: 40px; } .press { transition: scale 0.2s; width: 200px; } .press:active { scale: 0.9; } .hand { cursor: pointer; width: 200px; }';

function pressPage(body: string, style = ''): Promise<Page> {
  return fixturePage(`${PRESS_STYLE} ${style}`, body, { hasReducedMotion: false });
}

test('a card that shrinks under a press or shows a hand and does nothing is found', async () => {
  const page = await pressPage(
    '<main><p class="press size">Small</p><p class="press size">Large</p><p class="hand">Grapes <b>and pears</b></p></main>',
  );
  await expect(falseControlProblems(page)).resolves.toEqual([
    'p.press.size "Small" answers a press and does nothing, take its :active style away or make it a button',
    'p.hand "Grapes and pears" shows cursor: pointer and does nothing, take the cursor away or make it a button',
  ]);
});

test('a control, what is inside one, what holds one, and a label react as they should', async () => {
  const page = await pressPage(
    '<main><button class="press">Buy <span class="press hand">now</span></button><p class="press card"><a href="/">Home</a></p><label class="hand press">Name</label><p class="press tab" role="tab">Sizes</p><p class="press focus" tabindex="0">Pears</p></main>',
  );
  await expect(falseControlProblems(page)).resolves.toEqual([]);
});

test('a press that only paints its answer in the cursor, and one nobody sees, pass', async () => {
  const page = await pressPage(
    '<main><p class="drag">Drag</p><p class="press gone">Gone</p><p class="mark">Mark</p></main>',
    '.drag { cursor: grab; } .drag:active { cursor: grabbing; } .gone { opacity: 0; } .mark:active { cursor: default; }',
  );
  await expect(falseControlProblems(page)).resolves.toEqual([]);
});

test('a part that a script answers, by itself or from the page, is a control', async () => {
  const page = await pressPage(
    [
      '<main><p class="press own">Own</p><p class="hand shared" data-open>Shared</p><p class="hand toy">Toy</p><p class="hand away">Away</p><p class="hand popup">Popup</p><p class="hand search">Search</p><output></output></main>',
      '<script>const open = () => document.querySelector("output").append("Open"); const listen = (selector, answer) => document.querySelector(selector).addEventListener("click", answer);',
      'listen(".own", open); listen(".away", () => location.assign("/pears")); listen(".popup", () => window.open("/pears")); listen(".search", () => fetch("/pears"));',
      'listen(".toy", ({ currentTarget }) => currentTarget.animate([{ rotate: "9deg" }], 10));',
      'document.addEventListener("click", ({ target }) => target.closest("[data-open]") && open());</script>',
    ].join('\n'),
  );
  await expect(falseControlProblems(page)).resolves.toEqual([]);
});

test('what the page writes on every click, or by itself once, is no answer', async () => {
  const page = await pressPage(
    [
      '<main><button aria-expanded="false">Menu</button><p class="press">Small</p><output></output></main>',
      '<script>document.addEventListener("click", () => document.querySelector("button").setAttribute("aria-expanded", "false"));',
      'document.addEventListener("click", () => document.querySelector("output").append("Late"), { once: true });</script>',
    ].join('\n'),
  );
  await expect(falseControlProblems(page)).resolves.toEqual([
    'p.press "Small" answers a press and does nothing, take its :active style away or make it a button',
  ]);
});

test('a covered part is left out', async () => {
  const page = await pressPage(
    '<main><p class="press">Small</p><div class="cover"></div></main>',
    '.cover { inset: 0; position: fixed; }',
  );
  await expect(falseControlProblems(page)).resolves.toEqual([]);
});
