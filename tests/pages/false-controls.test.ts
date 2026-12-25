import type { Page } from '@playwright/test';
import { expect, test } from 'vitest';
import { falseControlProblems } from '#source/pages/false-controls';
import { FIXTURE_ADDRESS, realFramePage } from '#tests/pages/fixture-page';

const PRESS_STYLE =
  'main { padding: 40px; } .press { transition: scale 0.2s; width: 200px; } .press:active { scale: 0.9; } .hand { cursor: pointer; width: 200px; }';

function pressPage(body: string, style = ''): Promise<Page> {
  return realFramePage(`${PRESS_STYLE} ${style}`, body, { hasReducedMotion: false });
}

test('a card that shrinks under a press or shows a hand and does nothing is found', async () => {
  const page = await pressPage(
    '<main><p class="press size">Small</p><p class="press size">Large</p><p class="hand">Grapes <b>and pears</b></p></main>',
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([
    'p.press.size "Small" answers a press and does nothing, take its :active style away or make it a button',
    'p.hand "Grapes and pears" shows cursor: pointer and does nothing, take the cursor away or make it a button',
  ]);
});

test('a control, what is inside one, what holds one, and a label react as they should', async () => {
  const page = await pressPage(
    '<main><button class="press">Buy <span class="press hand">now</span></button><p class="press card"><a href="/">Home</a></p><label class="hand press">Name</label><p class="press tab" role="tab">Sizes</p><p class="press focus" tabindex="0">Pears</p></main>',
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([]);
});

test('a press that only paints its answer in the cursor, and one nobody sees, pass', async () => {
  const page = await pressPage(
    '<main><p class="drag">Drag</p><p class="press gone">Gone</p><p class="mark">Mark</p></main>',
    '.drag { cursor: grab; } .drag:active { cursor: grabbing; } .gone { opacity: 0; } .mark:active { cursor: default; }',
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([]);
});

test('a part that listens for a press is a control, whatever its answer is', async () => {
  const page = await pressPage(
    [
      '<main><p class="press own">Own</p><p class="hand"><b class="inner">Inner</b></p><div class="list"><p class="hand">Row</p></div></main>',
      '<script>for (const part of document.querySelectorAll(".own, .inner, .list")) part.addEventListener("pointerdown", () => scrollTo(0, 0));</script>',
    ].join('\n'),
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([]);
});

test('a part that the whole page answers for is a control, also when it is pressed again', async () => {
  const page = await pressPage(
    [
      '<main><p class="hand" data-pick>Pick</p><p class="hand away" data-go="/pears">Away</p><p class="hand popup" data-open="/pears">Popup</p><p class="hand theme" data-theme-name="dark">Dark</p></main><button aria-expanded="false">Menu</button>',
      '<script>document.addEventListener("click", ({ target }) => { const { dataset } = target; if (dataset.pick != null) { target.classList.add("picked"); return; }',
      'if (dataset.go) location.assign(dataset.go); if (dataset.open) open(dataset.open); if (dataset.themeName) document.documentElement.dataset.theme = dataset.themeName;',
      'document.querySelector("button").setAttribute("aria-expanded", "false"); });</script>',
    ].join('\n'),
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([]);
  expect(page.url()).toBe(FIXTURE_ADDRESS);
});

test('what the page writes on every click, on the first one, or by itself is no answer', async () => {
  const page = await pressPage(
    [
      '<main><button aria-expanded="false">Menu</button><p class="press">Small</p><output></output></main>',
      '<script>const output = document.querySelector("output"); const tick = () => { output.textContent = String(performance.now()); requestAnimationFrame(tick); }; tick();',
      'document.addEventListener("click", () => document.querySelector("button").setAttribute("aria-expanded", "false"));',
      'document.addEventListener("click", () => fetch("/report")); document.addEventListener("pointerdown", () => output.append("Late"), { once: true });</script>',
    ].join('\n'),
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([
    'p.press "Small" answers a press and does nothing, take its :active style away or make it a button',
  ]);
});

test('an answer that looks like the one of the page, or that comes a moment later, counts', async () => {
  const page = await pressPage(
    [
      '<main><p class="press same" data-tab="figs">Figs</p><p class="press late">Kiwis</p><p class="press later">Plums</p><p class="press near">Pears</p><i id="grapes"></i><i id="figs"></i></main>',
      '<script>document.addEventListener("click", ({ target }) => {',
      'if (target.matches(".late")) { requestAnimationFrame(() => { document.title = "Kiwis"; }); return; }',
      'if (target.matches(".later")) { fetch("/plums").then(() => { document.title = "Plums"; }); return; }',
      'document.querySelector("#" + (target.dataset.tab ?? "grapes")).className = "open"; });</script>',
    ].join('\n'),
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([
    'p.press.near "Pears" answers a press and does nothing, take its :active style away or make it a button',
  ]);
});

test('a press that sends the visitor away does not stop the check', async () => {
  const page = await pressPage(
    [
      '<main><p class="press away">Away</p><p class="press still">Small</p></main>',
      '<script>document.addEventListener("pointerdown", ({ target }) => { if (target.matches(".away")) location.assign("/pears"); });</script>',
    ].join('\n'),
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([
    'p.press.still "Small" answers a press and does nothing, take its :active style away or make it a button',
  ]);
  expect(page.url()).toBe(FIXTURE_ADDRESS);
});

test('a press that only moves what is inside the part is a press too', async () => {
  const page = await pressPage(
    '<main><div class="card"><b>Grapes</b></div></main>',
    '.card:active b { opacity: 0.5; }',
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([
    'div.card "Grapes" answers a press and does nothing, take its :active style away or make it a button',
  ]);
  const marked = await pressPage(
    '<main><div class="card">Grapes</div></main>',
    '.card::after { content: "+"; display: block; } .card:active::after { scale: 0.5; }',
  );
  await expect(falseControlProblems(marked)).resolves.toStrictEqual([
    'div.card "Grapes" answers a press and does nothing, take its :active style away or make it a button',
  ]);
});

test('a covered part is left out', async () => {
  const page = await pressPage(
    '<main><p class="press">Small</p><div class="cover"></div></main>',
    '.cover { inset: 0; position: fixed; }',
  );
  await expect(falseControlProblems(page)).resolves.toStrictEqual([]);
});
