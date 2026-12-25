import type { Page } from '@playwright/test';
import { afterEach, expect, test, vi } from 'vitest';
import { configuration, defaultConfiguration } from '#source/configuration';
import { openDialogProblems } from '#source/pages/open-dialogs';
import { PageScreen, PageTheme } from '#source/pages/page-browser';
import { solidImage } from '#tests/pages/fixture-image';
import { realFramePage } from '#tests/pages/fixture-page';

const DIM_STYLE = '@media (prefers-color-scheme: dark) { .dim { filter: brightness(0.8); } }';
const LATE_PICTURE = '<img alt="Grapes" class="late" loading="lazy" src="/late.png">';
const OPENER_SCRIPT = [
  '<script>',
  "for (const button of document.querySelectorAll('[data-opens]')) {",
  "  button.addEventListener('click', () => {",
  "    const dialog = document.querySelector('#' + button.dataset.opens);",
  '    if (dialog instanceof HTMLDialogElement) { dialog.showModal(); } else { dialog.hidden = false; }',
  "    if (dialog.hasAttribute('tabindex')) { dialog.focus(); }",
  '  });',
  '}',
  '</script>',
].join('');
const STYLE = [
  'body { background: white; color: black; }',
  'button { background: white; border: 1px solid; color: black; height: 44px; min-width: 44px; }',
  'dialog { background: white; border: 0; color: black; padding: 20px; }',
  'dialog:focus { outline: none; }',
  'h2 { margin: 0; }',
  '.late { display: block; width: 200px; }',
].join(' ');
const picture = solidImage({ colorBytes: 'ffd700', heightInPixels: 100, widthInPixels: 200 });
const PICTURE_ADDRESS = `data:image/png;base64,${picture.toString('base64')}`;

vi.mock(import('#source/configuration'), { spy: true });

afterEach(() => {
  vi.mocked(configuration).mockReset();
});

test('a dialog that holds the place of its pictures has no problem', async () => {
  const page = await dialogPage('.late { aspect-ratio: 2; }', dialog(LATE_PICTURE));
  await expect(openDialogProblems(page)).resolves.toStrictEqual([]);
});

test('a dialog that grows when its pictures arrive is found', async () => {
  const page = await dialogPage('', dialog(LATE_PICTURE));
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    'the dialog of "Zoom" goes from 240 by 120 to 240 by 220 pixels when its pictures arrive, give each picture a box with its ratio',
  ]);
});

test('a control that a late picture pushes down is found', async () => {
  const page = await dialogPage(
    'dialog { box-sizing: border-box; height: 300px; }',
    dialog(`${LATE_PICTURE}<button type="button">Buy</button>`),
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    '"Buy" moves in the dialog of "Zoom" when its pictures arrive, give each picture a box with its ratio',
  ]);
});

test('a part that scrolls inside the dialog is not taken for one that moved', async () => {
  const page = await dialogPage(
    '.inner { height: 200px; overflow: auto; } .late { aspect-ratio: 2; } .space { height: 900px; }',
    dialog(
      `<div class="inner"><h3>Ripe</h3>${LATE_PICTURE}<div class="space"></div><button type="button">Buy</button></div>`,
    ),
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([]);
});

test('a dialog that changes with no late picture is left out', async () => {
  const script =
    "<script>let width = 300; const grow = () => { width += 1; document.querySelector('.note').style.width = width + 'px'; requestAnimationFrame(grow); }; grow();</script>";
  const page = await dialogPage('', `${dialog('<p class="note">Ripe</p>')}${script}`);
  await expect(openDialogProblems(page)).resolves.toStrictEqual([]);
});

test('a dialog that closes when the window changes does not answer for the page', async () => {
  const body = [
    '<p class="wide">Ripe grapes of the valley</p><p>Vinyl NaN</p>',
    dialog(''),
    "<script>addEventListener('resize', () => { document.querySelector('dialog').close(); });</script>",
  ].join('');
  const style = '.wide { background: silver; width: 500px; }';
  const phone = await dialogPage(style, body, { screen: PageScreen.PHONE });
  await expect(openDialogProblems(phone)).resolves.toStrictEqual([]);
  await expect(openDialogProblems(await dialogPage(style, body))).resolves.toStrictEqual([]);
});

test('a focus ring that the mouse leaves on a button of the dialog is found', async () => {
  const page = await dialogPage('', dialog('', { attributes: '' }));
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    'the mouse opens the dialog of "Zoom" with a focus ring on "Close", give the focus to the dialog itself',
  ]);
});

test('a button that shows no ring and a field with the focus are left out', async () => {
  const bare = await dialogPage(
    'button:focus-visible { outline: none; }',
    dialog('', { attributes: '' }),
  );
  await expect(openDialogProblems(bare)).resolves.toStrictEqual([]);
  const field = await dialogPage(
    '',
    dialog('<input aria-label="Name" autofocus>', { attributes: '' }),
  );
  await expect(openDialogProblems(field)).resolves.toStrictEqual([]);
});

test('a dialog brighter than the page in the dark theme is found', async () => {
  const pagePicture = `<img alt="Pears" class="dim" src="${PICTURE_ADDRESS}">`;
  const bright = dialog(`<img alt="Pears" src="${PICTURE_ADDRESS}">`);
  const page = await dialogPage(DIM_STYLE, `${pagePicture}${bright}`, { theme: PageTheme.DARK });
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    'the dialog of "Zoom" shows its picture brighter than the page does, give it the same filter',
  ]);
  const light = await dialogPage(DIM_STYLE, `${pagePicture}${bright}`);
  await expect(openDialogProblems(light)).resolves.toStrictEqual([]);
  const wrapped = dialog(`<div class="dim"><img alt="Pears" src="${PICTURE_ADDRESS}"></div>`);
  const same = await dialogPage(DIM_STYLE, `${pagePicture}${wrapped}`, { theme: PageTheme.DARK });
  await expect(openDialogProblems(same)).resolves.toStrictEqual([]);
});

test('a dark layer over the dialog picture dims it like a filter does', async () => {
  for (const style of [
    layerStyle('rgb(0 0 0 / 20%)'),
    layerStyle('oklch(0 0 0 / 20%)', '.layer { transform: scale(1.5); }'),
    '.layer { background: black; } .layer img { opacity: 0.8; }',
  ]) {
    await expect(layeredProblems(style)).resolves.toStrictEqual([]);
  }
});

test('a layer that does not darken the dialog picture leaves it bright', async () => {
  for (const style of [
    layerStyle('transparent'),
    layerStyle('rgb(255 255 255 / 20%)'),
    layerStyle('rgb(0 0 0 / 20%)', '.layer::before { content: none; }'),
    layerStyle('rgb(0 0 0 / 20%)', '.layer::before { height: 10px; }'),
    layerStyle('rgb(0 0 0 / 20%)', '.layer::before { left: 100%; }'),
    layerStyle('rgb(0 0 0 / 20%)', '.layer img { position: relative; z-index: 1; }'),
    '.layer { background: black; height: 40px; overflow: hidden; }',
  ]) {
    await expect(layeredProblems(style)).resolves.toStrictEqual([
      'the dialog of "Zoom" shows its picture brighter than the page does, give it the same filter',
    ]);
  }
});

test('a page that leaves some pictures bright only answers for the one under the opener', async () => {
  const pictures = `<img alt="Pears" class="dim" src="${PICTURE_ADDRESS}"><img alt="Figs" src="${PICTURE_ADDRESS}">`;
  const bright = dialog(`<img alt="Pears" src="${PICTURE_ADDRESS}">`);
  const mixed = await dialogPage(DIM_STYLE, `${pictures}${bright}`, { theme: PageTheme.DARK });
  await expect(openDialogProblems(mixed)).resolves.toStrictEqual([]);
  const covered = await dialogPage(
    `${DIM_STYLE} .opener { height: 100px; left: 0; opacity: 0.99; position: absolute; top: 0; width: 200px; }`,
    `${pictures}${bright}`,
    { theme: PageTheme.DARK },
  );
  await expect(openDialogProblems(covered)).resolves.toStrictEqual([
    'the dialog of "Zoom" shows its picture brighter than the page does, give it the same filter',
  ]);
});

test('a page picture that only loads near the opener is compared too', async () => {
  const page = await dialogPage(
    `${DIM_STYLE} .space { height: 6000px; }`,
    [
      '<div class="space"></div>',
      '<img alt="Pears" class="dim" loading="lazy" src="/late.png">',
      dialog(`<img alt="Pears" src="${PICTURE_ADDRESS}">`),
      '<div class="space"></div>',
    ].join(''),
    { theme: PageTheme.DARK },
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    'the dialog of "Zoom" shows its picture brighter than the page does, give it the same filter',
  ]);
});

test('a drawing and a small picture are left out of the dark theme', async () => {
  const drawing =
    'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 1"/%3E';
  const page = await dialogPage(
    DIM_STYLE,
    `<img alt="Pears" class="dim" src="${PICTURE_ADDRESS}">${dialog(
      `<img alt="Map" src='${drawing}' width="200"><img alt="Pears" src="${PICTURE_ADDRESS}" width="60">`,
    )}`,
    { theme: PageTheme.DARK },
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([]);
});

test('a faint text and a button without a name are found in the dialog, also after a scroll', async () => {
  const page = await dialogPage(
    'dialog { max-height: 300px; overflow: auto; } .space { height: 900px; } .faint { color: rgb(200 200 200); }',
    `<p class="faint">Ripe</p>${dialog(
      '<div class="space"></div><p class="faint note">Picked today</p><button type="button"></button>',
    )}`,
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(
      /^\.note fails color-contrast: .*contrast of 1\.67.*, in the dialog of "Zoom"$/u,
    ),
    expect.stringMatching(/fails button-name: .*, in the dialog of "Zoom"$/u),
  ]);
});

test('a dialog written inside a small box that hides what leaves it is read whole', async () => {
  const page = await dialogPage(
    '.card { height: 40px; overflow: hidden; width: 60px; } .note { color: rgb(200 200 200); }',
    `<div class="card">${dialog('<p class="note">Picked today</p>')}</div>`,
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/^p fails color-contrast: .*, in the dialog of "Zoom"$/u),
  ]);
});

test('a tall dialog is read to its end when the layer around it scrolls', async () => {
  const page = await dialogPage(
    '.layer { inset: 0; overflow: auto; position: fixed; } [role="dialog"] { background: white; } .space { height: 2000px; } .note { color: rgb(200 200 200); }',
    [
      '<button aria-haspopup="dialog" data-opens="sheet" type="button">Sort</button>',
      '<div class="layer"><div aria-label="Sort" hidden id="sheet" role="dialog" tabindex="-1">',
      '<div class="space"></div><p class="note">By name</p></div></div>',
    ].join(''),
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/fails color-contrast: .*, in the dialog of "Sort"$/u),
  ]);
});

test('a sheet fixed to the screen is read whole though a small box holds it', async () => {
  const page = await dialogPage(
    '.card { height: 40px; overflow: hidden; width: 60px; } .note { color: rgb(200 200 200); } [role="dialog"] { background: white; inset: 300px 0 0; position: fixed; }',
    [
      '<button aria-haspopup="dialog" data-opens="sheet" type="button">Sort</button>',
      '<div class="card"><div aria-label="Sort" hidden id="sheet" role="dialog" tabindex="-1">',
      '<p class="note">By name</p></div></div>',
    ].join(''),
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/fails color-contrast: .*, in the dialog of "Sort"$/u),
  ]);
});

test('a short control and a text that leaves its box are found on the phone', async () => {
  const body = [
    '<button class="short" type="button">Outside</button>',
    dialog(
      '<p class="tag">Ripe grapes of the valley</p><button class="short" type="button">Buy</button>',
    ),
  ].join('');
  const style =
    '.short { height: 30px; } .tag { background: silver; font: 20px/1.5 monospace; white-space: nowrap; width: 310px; } dialog { max-width: none; padding: 0; }';
  const page = await dialogPage(style, body, { screen: PageScreen.PHONE });
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    '"Buy" answers a finger on an area 30 pixels tall, and it needs 44, in the dialog of "Zoom"',
    '"Ripe grapes of the valley" leaves its box with letters 1.3 times as large at 320 pixels, in the dialog of "Zoom"',
    '"Ripe grapes of the valley" leaves its box with letters 1.3 times as large at 360 pixels, in the dialog of "Zoom"',
    '"Ripe grapes of the valley" leaves its box with letters 1.3 times as large at 390 pixels, in the dialog of "Zoom"',
  ]);
  expect(page.viewportSize()).toStrictEqual({ height: 844, width: 390 });
  const desktop = await dialogPage(style, body);
  await expect(openDialogProblems(desktop)).resolves.toStrictEqual([]);
  vi.mocked(configuration).mockReturnValue({
    ...defaultConfiguration(),
    skippedPageChecks: { 'text-fit': 'the letters keep their size', 'touch-area': 'a mouse only' },
  });
  const lenient = await dialogPage(style, body, { screen: PageScreen.PHONE });
  await expect(openDialogProblems(lenient)).resolves.toStrictEqual([]);
});

test('a value that escaped from the code is found in the dialog', async () => {
  const body = `<p>Vinyl NaN</p>${dialog('<p>Kit undefined</p>')}`;
  await expect(openDialogProblems(await dialogPage('', body))).resolves.toStrictEqual([
    'the text of <p> shows "undefined" in "Kit undefined", write it for people or leave it out, in the dialog of "Zoom"',
  ]);
});

test('one opener of each look is pressed, the one with the longest text', async () => {
  const page = await dialogPage(
    '',
    [
      controlledDialog('figs', 'Figs'),
      controlledDialog('grapes', 'Grapes of the valley'),
      controlledDialog('pears', 'Pears'),
      controlledDialog('plums', 'Plums of the other valley').replace('<button', '<button disabled'),
      '<button aria-controls="answer" data-opens="answer" type="button">Why?</button>',
      '<p hidden id="answer">Because</p>',
      '<button aria-haspopup="dialog" type="button">Broken</button>',
      '<button aria-haspopup="dialog" class="off" disabled type="button">Off</button>',
      '<button aria-haspopup="dialog" class="gone" hidden type="button">Hidden</button>',
    ].join(''),
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    'the mouse opens the dialog of "Grapes of the valley" with a focus ring on "Close", give the focus to the dialog itself',
  ]);
});

test('an opener under something else is still pressed, and a hidden dialog is not read', async () => {
  const page = await dialogPage(
    '.notice { background: white; inset: 0; position: fixed; } .note { color: rgb(200 200 200); } [role="dialog"] { inset: 0; position: fixed; }',
    [
      '<div aria-label="Basket" hidden role="dialog"><p class="note">Empty</p></div>',
      '<button aria-haspopup="dialog" data-opens="sheet" type="button">Sort</button>',
      '<div class="notice"></div>',
      '<div aria-label="Sort" hidden id="sheet" role="dialog" tabindex="-1"><p class="note">By name</p></div>',
    ].join(''),
  );
  await expect(openDialogProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/fails color-contrast: .*, in the dialog of "Sort"$/u),
  ]);
});

function controlledDialog(id: string, title: string): string {
  return `<button aria-controls="${id}" data-opens="${id}" type="button">${title}</button><dialog aria-label="${title}" id="${id}"><p>${title}</p><button aria-label="Close" type="button"></button></dialog>`;
}

function dialog(content: string, { attributes = 'tabindex="-1"' } = {}): string {
  return [
    '<button aria-haspopup="dialog" class="opener" data-opens="zoom" type="button">Zoom</button>',
    `<dialog aria-labelledby="zoom-title" id="zoom" ${attributes}><h2 id="zoom-title">Zoom</h2>${content}`,
    '<button aria-label="Close" class="close" type="button">x</button></dialog>',
  ].join('');
}

async function dialogPage(
  style: string,
  body: string,
  options: Parameters<typeof realFramePage>[2] = {},
): Promise<Page> {
  const page = await realFramePage(
    `${STYLE} ${style}`,
    `<main>${body}</main>${OPENER_SCRIPT}`,
    options,
  );
  await page.route('**/late.png', (route) =>
    route.fulfill({ body: picture, contentType: 'image/png' }),
  );
  return page;
}

async function layeredProblems(style: string): Promise<ReadonlyArray<string>> {
  const layered = dialog(`<div class="layer"><img alt="Pears" src="${PICTURE_ADDRESS}"></div>`);
  const page = await dialogPage(
    `${DIM_STYLE} ${style}`,
    `<img alt="Pears" class="dim" src="${PICTURE_ADDRESS}">${layered}`,
    { theme: PageTheme.DARK },
  );
  return openDialogProblems(page);
}

function layerStyle(color: string, style = ''): string {
  return `.layer { position: relative; } .layer::before { background: ${color}; content: ''; inset: 0; position: absolute; } ${style}`;
}
