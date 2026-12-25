import { expect, test } from 'vitest';
import type { Phrase, PhrasePart } from '#source/pages/phrase-parts';
import { brokenPhraseProblems, gluedTexts } from '#source/pages/broken-phrases';
import { fixturePage } from '#tests/pages/fixture-page';

const NARROW_STYLE = 'p { font: 20px/1.5 monospace; margin: 0; width: 110px; }';

test('a number that leaves its unit on another line is found', async () => {
  const page = await fixturePage(
    NARROW_STYLE,
    [
      '<main>',
      '<p>Vinyl 4x4 cm</p>',
      '<p>Vinyl <b>2 x 5</b> cm</p>',
      '<p>Paper <span>500</span> g</p>',
      '<p>Price R$ 32,90</p>',
      '<p>Up to 10 % off</p>',
      '</main>',
    ].join(''),
  );
  const advice =
    'breaks between two lines at 320, 360, 390, 768, 1440 pixels, keep it whole with a no-break space';
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([
    `"4x4 cm" ${advice}`,
    `"2 x 5 cm" ${advice}`,
    `"500 g" ${advice}`,
    `"R$ 32,90" ${advice}`,
    `"10 %" ${advice}`,
  ]);
});

test('a whole measure, a count, and a number of another block are left out', async () => {
  const page = await fixturePage(
    `${NARROW_STYLE} .price { font-size: 40px; vertical-align: super; } .row { display: flex; flex-direction: column; } .reader { clip-path: inset(50%); height: 1px; overflow: hidden; position: absolute; width: 1px; }`,
    [
      '<main>',
      '<p>Vinyl 4x4\u00A0cm</p>',
      '<p>R$\u00A0<b class="price">32</b></p>',
      '<p>4x4<i></i>\u00A0cm</p>',
      '<p>Kit de 40 etiquetas</p>',
      '<p>Kit of 12<br>g and more</p>',
      '<p class="row"><span>12</span> cm</p>',
      '<p>Ready in 3 dias</p>',
      '<p class="reader">Vinyl 5x5 cm</p>',
      '<pre>const size = 4\ncm</pre>',
      '</main>',
    ].join(''),
  );
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([]);
});

test('the widths that break a measure are named together', async () => {
  const page = await fixturePage(
    'p { font: 20px/1.5 monospace; margin: 0; }',
    '<main><p>Stickers made of vinyl 4x4 cm</p></main>',
  );
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([
    '"4x4 cm" breaks between two lines at 320 pixels, keep it whole with a no-break space',
  ]);
  expect(page.viewportSize()).toStrictEqual({ height: 900, width: 1440 });
});

test('a value that escaped from the code is found in the texts and in the attributes', async () => {
  const page = await fixturePage(
    '',
    [
      '<main>',
      '<p>Kit undefined</p><p hidden>R$ NaN</p><p>[object Object]</p><p>null</p>',
      '<time>2026-12-24T10:00:00.000Z</time>',
      '<button aria-label="Open Invalid Date" title="undefined">Open</button>',
      '<img alt="null grapes"><input placeholder="2026-12-24">',
      '</main>',
    ].join(''),
  );
  const advice = 'write it for people or leave it out';
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([
    `the text of <p> shows "undefined" in "Kit undefined", ${advice}`,
    `the text of <p> shows "NaN" in "R$ NaN", ${advice}`,
    `the text of <p> shows "[object Object]" in "[object Object]", ${advice}`,
    `the text of <p> shows "null" in "null", ${advice}`,
    `the text of <time> shows "2026-12-24T10:00:00.000Z" in "2026-12-24T10:00:00.000Z", ${advice}`,
    `the aria-label of <button> shows "Invalid Date" in "Open Invalid Date", ${advice}`,
    `the title of <button> shows "undefined" in "undefined", ${advice}`,
    `the alt of <img> shows "null" in "null grapes", ${advice}`,
    `the placeholder of <input> shows "2026-12-24" in "2026-12-24", ${advice}`,
  ]);
});

test('a word that only looks like a value and a script are left out', async () => {
  const page = await fixturePage(
    '',
    '<main><p>Nan annulled 79 99921-1250 on 24/12/2026</p><code>undefined</code><script>const value = null;</script><time datetime="2026-12-24">Today</time></main>',
  );
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([]);
});

test('two texts that lost the space between them are found', async () => {
  const page = await fixturePage(
    '.label { display: inline-block; }',
    [
      '<main>',
      '<p><strong>Inclui:</strong><span>3 unidades</span></p>',
      '<p>© <span>2026</span>Todos os direitos</p>',
      '<p><b class="label">Entrega: </b>em Aracaju</p>',
      '<p><b>Kit pequeno</b><i>Novo</i></p>',
      '</main>',
    ].join(''),
  );
  const advice = 'have no space between them, write one in the markup';
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([
    `"Inclui:" and "3 unidades" ${advice}`,
    `"2026" and "Todos os direitos" ${advice}`,
    `"Entrega:" and "em Aracaju" ${advice}`,
    `"Kit pequeno" and "Novo" ${advice}`,
  ]);
});

test('texts apart by a space, a gap, a picture, or a line are left out', async () => {
  const page = await fixturePage(
    'b { margin-right: 4px; } .row { display: flex; } .block { display: block; } .tight { word-spacing: -0.1em; }',
    [
      '<main>',
      '<p><strong>Inclui:</strong> <span>3 unidades</span></p>',
      '<p class="tight"><strong>Inclui:</strong> <span>3 unidades</span></p>',
      '<p><b>Inclui:</b><span>3 unidades</span></p>',
      '<p class="row"><strong>Inclui:</strong><span>3 unidades</span></p>',
      '<p><strong>Inclui:</strong><span class="block">3 unidades</span></p>',
      '<p><i>Inclui:</i><svg height="16" width="16"></svg><span>3 unidades</span></p>',
      '<p>Natal <span>pint</span>ura, <span>4</span>cm, <s>R$ 29</s><i>,90</i> and <u>shop</u>, open</p>',
      '<p>Kit pequeno<sup>1</sup> e grande</p>',
      '<p>Das <b>12</b>:<i>30</i>, por R$ <b>32</b>,<i>90</i></p>',
      '<p><i>Natal</i><span>Colorido</span></p>',
      '</main>',
    ].join(''),
  );
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([]);
});

test('a text that the page hides is left out', async () => {
  const page = await fixturePage(
    `${NARROW_STYLE} .gone { visibility: hidden; }`,
    '<main><p>Kits</p><p class="gone">Vinyl 4x4 cm</p><p class="gone">Kit · <span></span></p><p class="gone"><b>Inclui:</b><i>3 kits</i></p></main>',
  );
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([]);
});

test('a separator with nothing beside it is found', async () => {
  const page = await fixturePage(
    '.row { display: flex; }',
    [
      '<main>',
      '<p><span>Kit</span> · <span></span></p>',
      '<p><span></span>, Aracaju</p>',
      '<p>Kit · <span></span> · 40 etiquetas</p>',
      '<p>Kit pequeno • </p>',
      '</main>',
    ].join(''),
  );
  const advice = 'has a loose separator, leave it out when the value beside it is empty';
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([
    `"Kit ·" ${advice}`,
    `", Aracaju" ${advice}`,
    `"Kit · · 40 etiquetas" ${advice}`,
    `"Kit pequeno •" ${advice}`,
  ]);
});

test('a separator between two values, also of other blocks, is left out', async () => {
  const page = await fixturePage(
    '.row { display: flex; flex-wrap: wrap; } .row span { white-space: nowrap; } .block { display: block; } .icon { background: black; display: inline-block; height: 16px; width: 16px; }',
    [
      '<main>',
      '<p>Pix ou cartão · Garantia de 7 dias</p>',
      '<p class="row"><span>Ateliê Espaço Criativo</span><span>· Etiquetas personalizadas</span></p>',
      '<p class="row"><span>Kit</span><span>·</span><span>40 etiquetas</span></p>',
      '<p class="row"><svg height="16" width="16"></svg><span>· 4,9</span></p>',
      '<p><svg height="16" width="16"></svg> · 4,9</p>',
      '<p class="row" dir="rtl"><span>Kit grande</span><span>· 60 etiquetas</span></p>',
      '<p><i class="icon"></i> · 4,9</p>',
      '<ul><li>· Vinil</li><li>· Papel</li></ul>',
      '<p><b>Milene</b> • Aracaju</p>',
      '<ul class="row">\n<li><a href="/">Kits</a> |</li>\n<li>Kit pequeno</li>\n</ul>',
      '<ul>\n<li>· Cola</li>\n<li>· Tesoura</li>\n</ul>',
      '<h1><span class="block">Para a mochila,</span><span class="block">o caderno e mais</span></h1>',
      '</main>',
    ].join(''),
  );
  await expect(brokenPhraseProblems(page)).resolves.toStrictEqual([]);
});

test('only the parts on the same line are glued', () => {
  const label = part({ left: 0, parentIndex: 0, right: 60, text: 'Inclui:' });
  const count = part({ left: 60, parentIndex: 1, right: 160, text: '3 unidades' });
  const phrase = (next: PhrasePart): Phrase => ({
    parts: [label, next],
    text: 'Inclui:3 unidades',
  });
  expect(gluedTexts(phrase(count))).toStrictEqual(['"Inclui:" and "3 unidades"']);
  const before = part({ left: -100, parentIndex: 1, right: 0, text: '3 unidades' });
  expect(gluedTexts(phrase(before))).toStrictEqual(['"Inclui:" and "3 unidades"']);
  const below = { ...count, firstBox: { bottom: 60, left: 60, right: 70, top: 40 } };
  expect(gluedTexts(phrase(below))).toStrictEqual([]);
  expect(gluedTexts(phrase({ ...count, parentIndex: 0 }))).toStrictEqual([]);
});

function part({ left, parentIndex, right, text }: PartPlace): PhrasePart {
  const box = { bottom: 20, left, right, top: 0 };
  return {
    firstBox: box,
    isRaised: false,
    lastBox: box,
    letterSizeInPixels: 16,
    parentIndex,
    text,
  };
}

type PartPlace = { left: number; parentIndex: number; right: number; text: string };
