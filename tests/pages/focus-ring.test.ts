import { expect, test } from 'vitest';
import { focusRingProblems } from '#source/pages/focus-ring';
import { fixturePage } from '#tests/pages/fixture-page';

test('a ring of the browser, of the control, around it, or inside it passes', async () => {
  const page = await fixturePage(
    [
      '.own:focus-visible { outline: 2px solid red; transition: outline 1s; }',
      '.card:has(:focus-visible) { box-shadow: 0 0 0 2px red; }',
      '.bare, .inner { outline: none; }',
      '.inner:focus-visible span { text-decoration: underline; }',
      '.field, .line { outline: none; }',
      '.field:focus-visible + label { text-decoration: underline; }',
      '.line { border: 1px solid red; border-bottom-color: blue; }',
      '.line:focus-visible { border-bottom-color: green; }',
      '.gone { display: none; outline: none; }',
    ].join('\n'),
    '<main><a href="/grapes/">Grapes</a><button class="own">Buy</button><p class="card"><a class="bare" href="/pears/">Pears</a><a class="bare small" href="/plums/">Plums</a></p><button class="inner"><span>Open</span></button><input class="field" id="name"><label for="name">Name</label><button class="line">Send</button><button class="gone">Gone</button></main>',
  );
  await expect(focusRingProblems(page)).resolves.toStrictEqual([]);
});

test('a control that hides its ring is found once for each look', async () => {
  const page = await fixturePage(
    '.flat:focus-visible { outline: none; } .zero:focus-visible { outline: 0 solid red; }',
    '<main><button>Start</button><button class="flat">Buy</button><button class="flat">Buy two</button><a aria-label="Shop" class="zero" href="/shop/">Go</a></main>',
  );
  await expect(focusRingProblems(page)).resolves.toStrictEqual([
    '<button> "Buy" looks the same with the keyboard focus, give it an outline',
    '<a> "Shop" looks the same with the keyboard focus, give it an outline',
  ]);
});

test('a box around a control never cuts its focus ring', async () => {
  const page = await fixturePage(
    [
      '.notice { overflow: hidden; }',
      '.roomy { overflow: hidden; padding: 8px; }',
      '.strip { display: flex; overflow-x: auto; }',
      'a:focus-visible, button:focus-visible { outline: 3px solid red; outline-offset: 2px; }',
      '.glow { box-shadow: 0 1px 2px gray; } .glow:focus-visible { box-shadow: 0 0 0 4px red; outline: none; }',
    ].join('\n'),
    '<main><p class="roomy"><a class="note" href="/terms/">Terms</a></p><p class="notice"><a class="note" href="/privacy/">Read more</a></p><p class="notice"><button class="glow">Glow</button></p><p class="roomy"><button>Close</button></p><div class="strip"><button aria-label="First" class="chip">1</button></div><a class="free" href="/grapes/">Grapes</a></main>',
  );
  await expect(focusRingProblems(page)).resolves.toStrictEqual([
    '<a> "Read more" has its focus ring cut by a box around it, give the box room or move the ring inside',
    '<button> "Glow" has its focus ring cut by a box around it, give the box room or move the ring inside',
    '<button> "First" has its focus ring cut by a box around it, give the box room or move the ring inside',
  ]);
});
