import { expect, test } from 'vitest';
import { centeredContentProblems } from '#source/pages/centered-content';
import { fixturePage, realFramePage } from '#tests/pages/fixture-page';

const ARROW = '<svg class="arrow" width="20" height="20"><path d="M0 0h20v20h-20z" /></svg>';
const DOT = '<svg width="20" height="20"><path d="M0 0h20v20h-20z" /></svg>';
const STYLE =
  'main { padding: 40px; } svg { display: block; } .surface { align-items: center; background: gold; display: flex; height: 60px; justify-content: center; width: 200px; }';

test('a surface with its content in the middle is right', async () => {
  const page = await fixturePage(STYLE, surface(`${DOT}<span>Buy the kit</span>`));
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('content that sits low is found', async () => {
  const page = await fixturePage(`${STYLE} svg { margin-top: 12px; }`, surface(DOT));
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([
    '<div> "surface" has 26.0 pixels above its content and 14.0 below, center the content',
  ]);
});

test('content that sits to one side of a row, a column, or a grid is found', async () => {
  for (const layout of ['display: flex', 'flex-direction: column', 'display: grid']) {
    const page = await fixturePage(
      `${STYLE} .surface { justify-items: center; ${layout}; } svg { margin-left: 12px; }`,
      surface(DOT),
    );
    await expect(centeredContentProblems(page)).resolves.toStrictEqual([
      '<div> "surface" has 96.0 pixels on the left of its content and 84.0 on the right, center the content',
    ]);
  }
});

test('a border or a shadow makes a surface, and the paint of a text does not', async () => {
  const style = `${STYLE} svg { margin-left: 12px; } .surface { background: none; }`;
  for (const edge of ['border: 1px solid', 'box-shadow: 0 1px 4px']) {
    const page = await fixturePage(`${style} .surface { ${edge}; }`, surface(DOT));
    await expect(centeredContentProblems(page)).resolves.toHaveLength(1);
  }
  const painted = await fixturePage(
    `${style} .surface { background: linear-gradient(red, blue) text; }`,
    surface(DOT),
  );
  await expect(centeredContentProblems(painted)).resolves.toStrictEqual([]);
});

test('text that sits to one side of a button is found', async () => {
  const button = '<main><button type="button" class="buy">Buy</button></main>';
  const style = 'button { background: gold; border: 0; padding: 12px 40px; width: 200px; }';
  const uneven = await fixturePage(`${style} button { text-indent: 20px; }`, button);
  await expect(centeredContentProblems(uneven)).resolves.toStrictEqual([
    expect.stringMatching(/^<button> "Buy" has [\d.]+ pixels on the left of its content/u),
  ]);
  const even = await fixturePage(style, button);
  await expect(centeredContentProblems(even)).resolves.toStrictEqual([]);
});

test('a header whose inner bar sits high is found', async () => {
  const style =
    'svg { display: block; } header { background: gold; } .bar { align-items: center; display: flex; height: 40px; }';
  const body = `<header><div class="bar">${DOT}</div></header>`;
  const high = await fixturePage(
    `${style} .bar { margin-bottom: 0; } svg { margin-bottom: 8px; }`,
    body,
  );
  await expect(centeredContentProblems(high)).resolves.toStrictEqual([
    '<header> "header" has 6.0 pixels above its content and 14.0 below, center the content',
  ]);
  const level = await fixturePage(style, body);
  await expect(centeredContentProblems(level)).resolves.toStrictEqual([]);
});

test('a drawing that sits off the center of its own picture is found', async () => {
  const style =
    'svg { display: block; } button { align-items: center; background: none; border: 0; display: flex; height: 44px; justify-content: center; padding: 0; width: 44px; }';
  const uneven = await fixturePage(style, iconButton('<path d="M4 10h16v14h-16z" />'));
  await expect(centeredContentProblems(uneven)).resolves.toStrictEqual([
    '<button> "Open the menu" has 20.0 pixels above its content and 10.0 below, center the content',
  ]);
  const even = await fixturePage(
    style,
    iconButton('<path d="M4 5h16v14h-16z" /><path d="M0 0h24v2h-24z" opacity="0" />'),
  );
  await expect(centeredContentProblems(even)).resolves.toStrictEqual([]);
});

test('lines that center on each other beside an arrow are found', async () => {
  const lines = `<span class="lines"><b>Order the kit now</b><i>$ 10</i></span>${ARROW}`;
  const style = `${STYLE} .surface { gap: 40px; width: 300px; } .lines { display: grid; line-height: 20px; text-align: center; }`;
  const uneven = await fixturePage(style, surface(lines));
  await expect(centeredContentProblems(uneven)).resolves.toStrictEqual([
    '<div> "Order the kit now$ 10" centers its lines on each other 30 pixels to the left of its middle, pin what stands beside them to one side',
  ]);
  const pinned = await fixturePage(
    `${style} .surface { position: relative; } .arrow { position: absolute; right: 10px; }`,
    surface(lines),
  );
  await expect(centeredContentProblems(pinned)).resolves.toStrictEqual([]);
  const even = await fixturePage(style, surface(lines.replace('$ 10', '<b>Order the kit now</b>')));
  await expect(centeredContentProblems(even)).resolves.toStrictEqual([]);
});

test('a box that leaves an empty room below its content is found', async () => {
  const style = '.notice { background: gold; padding: 16px; } p { height: 100px; margin: 0; }';
  const body = '<main><div class="notice"><p>Read this first</p></div></main>';
  const stretched = await fixturePage(`${style} .notice { height: 200px; }`, body);
  await expect(centeredContentProblems(stretched)).resolves.toStrictEqual([
    '<div> "Read this first" leaves 16 pixels above its content and 116 below, center the content or let the box end with it',
  ]);
  const fitted = await fixturePage(style, body);
  await expect(centeredContentProblems(fitted)).resolves.toStrictEqual([]);
});

test('an empty room below the content that has a reason is left out', async () => {
  const text = '<p>Read this first</p>';
  const page = await fixturePage(
    'main { display: grid; gap: 20px; } main > * { background: gold; } .box { height: 160px; padding: 16px; } .row { display: flex; } .tall { height: 500px; } p { margin: 0; } .total { position: sticky; top: 0; } .kept { visibility: hidden; } .high { margin-top: -40px; }',
    `<main>${[
      `<div class="box tall">${text}</div>`,
      `<section><div class="bare box">${text}</div></section>`,
      `<div class="box follows"><p class="total">Total</p></div>`,
      `<div class="box holds">${text}<p class="kept">Sold</p></div>`,
      `<div class="box overlaps"><p class="high">Kit</p></div>`,
      `<div class="row"><div class="card"><div class="body box">${text}</div></div><div class="card"></div></div>`,
    ].join('')}</main>`,
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('a button that shows only after the scroll is measured', async () => {
  const page = await realFramePage(
    `${STYLE} main { height: 5000px; } .surface { opacity: 0; position: fixed; top: 0; } svg { margin-top: 12px; }`,
    `${surface(DOT)}<script>addEventListener('scroll', () => { document.querySelector('.surface').style.opacity = scrollY > 0 && scrollY < 2000 ? 1 : 0; });</script>`,
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/^<div> "surface" has 26\.0 pixels above/u),
  ]);
});

test('a large drawing may sit a little off the middle of its circle', async () => {
  const page = await fixturePage(
    `${STYLE} .surface { height: 100px; width: 100px; } svg { margin-top: 4px; }`,
    surface(DOT),
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('a price larger than its line counts by its letters', async () => {
  const page = await fixturePage(
    '.offer { background: gold; padding: 20px; } b, i { display: block; font-size: 16px; line-height: 16px; } i { font-size: 40px; line-height: 20px; margin-bottom: 12px; }',
    '<main><div class="offer"><b>Buy</b><i>$ 10</i></div></main>',
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('an arrow at one end and a badge over a corner are left out', async () => {
  const page = await fixturePage(
    `${STYLE} .surface { box-sizing: border-box; padding: 0 20px; position: relative; } .label { flex: 1; text-align: center; } .label + .arrow { margin-left: -20px; } .badge { position: absolute; right: 0; top: 0; }`,
    [
      surface(`<span class="label">Buy</span>${ARROW}`),
      surface(`${DOT}<span class="badge">New</span>`),
    ].join(''),
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('a label between the middle and an arrow at the end is right', async () => {
  const page = await fixturePage(
    `${STYLE} .surface { box-sizing: border-box; display: grid; gap: 12px; grid-template-columns: 1fr auto 1fr; padding: 0 20px; } .label { background: tomato; grid-column: 2; height: 20px; width: 110px; }`,
    surface(`<span class="label"></span>${ARROW}`),
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('a text of several lines fills the width it has', async () => {
  const text = 'We use cookies to understand which pages people visit';
  const page = await fixturePage(
    `${STYLE} p { margin: 0; } .surface { height: auto; width: 300px; }`,
    surface(`${DOT}<p>${text} extraordinarily</p>`),
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('a small card with a loose text under a tight title is right', async () => {
  const page = await fixturePage(
    '.card { background: gold; padding: 16px; } h3 { font-size: 16px; line-height: 1.2; margin: 0; } p { font-size: 14px; line-height: 1.6; margin: 0; }',
    '<main><div class="card"><h3>Kit</h3><p>Labels</p></div></main>',
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('a surface that places its content on purpose is left out', async () => {
  const page = await fixturePage(
    `${STYLE} .uneven { box-sizing: border-box; padding: 10px 40px 24px 0; } .filled { align-items: normal; display: block; text-align: center; } .filled svg { width: 40px; } .low { align-items: end; padding: 4px 0; } .side { align-items: start; flex-direction: column; text-align: center; } .flush { align-items: stretch; } .flush svg { margin-top: 40px; }`,
    ['uneven', 'filled', 'low', 'side', 'flush'].map((name) => surface(DOT, name)).join(''),
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('a tilted seal, a line of text, and content out of its surface are left out', async () => {
  const page = await fixturePage(
    `${STYLE} svg { margin-top: 12px; } .seal { rotate: 8deg; } mark { background: gold; padding: 4px 0; } mark svg { display: inline; } .skip { height: 20px; } .skip svg { margin-top: 40px; }`,
    [
      surface(DOT, 'seal'),
      `<main><p>Read <mark>the whole ${DOT} guide</mark></p></main>`,
      surface(DOT, 'skip'),
    ].join(''),
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('content that a style draws, a shadow holds, or a legend moves is left out', async () => {
  const page = await fixturePage(
    `${STYLE} .drawn::after { content: "New"; } .kept i { visibility: hidden; width: 40px; } fieldset { border: 2px solid; padding: 16px; }`,
    [
      surface(DOT, 'drawn'),
      surface(`${DOT}<i>Sold</i>`, 'kept'),
      surface(`<template shadowrootmode="open">${DOT}<slot></slot></template><b>Buy</b>`),
      `<main><fieldset><legend>Size</legend>${DOT}</fieldset></main>`,
    ].join(''),
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('units spread along a surface count as whole boxes', async () => {
  const page = await fixturePage(
    `${STYLE} .units { display: flex; justify-content: space-between; width: 180px; } .unit { width: 60px; }`,
    surface(
      `<div class="units"><span class="unit">1 d</span><span class="unit">2 h</span><span class="unit">3 min</span></div>`,
    ),
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('cards of a row that share one height are left out', async () => {
  const page = await fixturePage(
    '.row { display: flex; gap: 10px; } .card { background: gold; padding: 10px; width: 120px; } p { margin: 0; }',
    `<main><div class="row">${card('One<br>two')}${card('One')}</div></main>`,
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([]);
});

test('a card beside others that the row does not stretch ends with its content', async () => {
  const style =
    '.row { align-items: start; display: flex; gap: 10px; } .card { background: gold; box-sizing: border-box; padding: 10px; width: 120px; } .card:last-child { height: 160px; } p { margin: 0; }';
  const page = await fixturePage(
    style,
    `<main><div class="row">${card('One<br>two')}${card('One')}</div></main>`,
  );
  await expect(centeredContentProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/^<div> "KitOne" leaves 10 pixels above its content and \d+ below/u),
  ]);
});

test('in a row a text of one line stays in the middle, and one of several starts at the top', async () => {
  const style =
    '.row { display: flex; gap: 10px; } .chip { background: gold; padding: 10px; width: 120px; }';
  const one = await fixturePage(style, chipRow('One<br>two', 'Three'));
  await expect(centeredContentProblems(one)).resolves.toHaveLength(1);
  const several = await fixturePage(style, chipRow('One<br>two<br>three', 'Four<br>five'));
  await expect(centeredContentProblems(several)).resolves.toStrictEqual([]);
});

function card(text: string): string {
  return `<div class="card"><p>Kit</p><p>${text}</p></div>`;
}

function chipRow(...texts: ReadonlyArray<string>): string {
  return `<main><div class="row">${texts.map((text) => `<div class="chip">${text}</div>`).join('')}</div></main>`;
}

function iconButton(shape: string): string {
  return `<main><button type="button" aria-label="Open the menu"><svg width="24" height="24" viewBox="0 0 24 24">${shape}</svg></button></main>`;
}

function surface(content: string, name = ''): string {
  return `<main><div class="surface ${name}">${content}</div></main>`;
}
