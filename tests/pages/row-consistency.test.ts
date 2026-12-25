import { expect, test } from 'vitest';
import { rowConsistencyProblems } from '#source/pages/row-consistency';
import { fixturePage } from '#tests/pages/fixture-page';

const EVERY_WIDTH = 'at 360, 390, 640, 820, 1024, 1100, 1280, 1440 pixels';
const STYLE =
  '.row { display: flex; gap: 10px; } .card { background: gold; width: 150px; } h3, p { font: 16px/24px sans-serif; margin: 0; }';

test('the texts of a row take the same number of lines', async () => {
  const uneven = await fixturePage(STYLE, row(card('Pencils<br>and pens'), card('Books')));
  await expect(rowConsistencyProblems(uneven)).resolves.toStrictEqual([
    `"Pencilsand pens" takes 2 lines and "Books" beside it takes 1, give the texts of a row the same number of lines, ${EVERY_WIDTH}`,
  ]);
  const wrapped = await fixturePage(
    STYLE,
    row(`<div style="display: contents">${card('Pencils<br>and pens')}</div>`, card('Books')),
  );
  await expect(rowConsistencyProblems(wrapped)).resolves.toHaveLength(1);
  const even = await fixturePage(
    STYLE,
    row(card('Pencils<br>and pens'), card('Books<br>and bags')),
  );
  await expect(rowConsistencyProblems(even)).resolves.toStrictEqual([]);
});

test('texts of the same kind over each other are compared one by one', async () => {
  const uneven = await fixturePage(
    STYLE,
    row(card('Kit</p><p>One<br>two'), card('Sheet</p><p>Three')),
  );
  await expect(rowConsistencyProblems(uneven)).resolves.toStrictEqual([
    `"Onetwo" takes 2 lines and "Three" beside it takes 1, give the texts of a row the same number of lines, ${EVERY_WIDTH}`,
  ]);
  const another = await fixturePage(STYLE, row(card('Kit</p><p>One<br>two'), card('Sheet')));
  await expect(rowConsistencyProblems(another)).resolves.toStrictEqual([]);
});

test('a row that breaks at one width names that width', async () => {
  const page = await fixturePage(
    `${STYLE} br { display: none; } @media (min-width: 1300px) { br { display: inline; } }`,
    row(card('Pencils <br>and pens'), card('Books')),
  );
  await expect(rowConsistencyProblems(page)).resolves.toStrictEqual([
    '"Pencils and pens" takes 2 lines and "Books" beside it takes 1, give the texts of a row the same number of lines, at 1440 pixels',
  ]);
});

test('a price that one card pushes down is found, and a price pinned to the end is not', async () => {
  const body = row(
    '<div class="card"><h3>Kit</h3><p class="note">New</p><p class="price">$ 10</p></div>',
    '<div class="card"><h3>Sheet</h3><p class="price">$ 20</p></div>',
  );
  const shifted = await fixturePage(STYLE, body);
  await expect(rowConsistencyProblems(shifted)).resolves.toStrictEqual([
    `"$ 10" in "Kit" sits 24 pixels lower than "$ 20" in "Sheet" beside it, pin it to the same place in every card, ${EVERY_WIDTH}`,
  ]);
  const pinned = await fixturePage(
    `${STYLE} .card { display: flex; flex-direction: column; } .price { margin-top: auto; }`,
    body,
  );
  await expect(rowConsistencyProblems(pinned)).resolves.toStrictEqual([]);
});

test('a part keeps its name when its place in the card differs', async () => {
  const page = await fixturePage(
    STYLE,
    row(
      '<div class="card"><h3>Kit</h3><p>New</p><div><p data-part="price">$ 10</p></div></div>',
      '<div class="card"><h3>Sheet</h3><p data-part="price">$ 20</p></div>',
    ),
  );
  await expect(rowConsistencyProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/^"\$ 10" in "Kit" sits 24 pixels lower than "\$ 20" in "Sheet"/u),
  ]);
});

test('a small and a large text on the same line count as one line', async () => {
  const page = await fixturePage(
    `${STYLE} b { font-size: 24px; }`,
    row(card('$ <b>10</b>'), card('$ 20')),
  );
  await expect(rowConsistencyProblems(page)).resolves.toStrictEqual([]);
});

test('texts that may differ are left out', async () => {
  const long = 'One<br>two<br>three<br>four<br>five';
  const page = await fixturePage(
    `${STYLE} [aria-hidden], i { display: block; } i { rotate: 4deg; } small { display: block; position: absolute; }`,
    [
      row(card(long), card('One')),
      row(card('<blockquote>One<br>two</blockquote>'), card('<blockquote>One</blockquote>')),
      row(
        card('<span aria-hidden="true">One<br>two</span>'),
        card('<span aria-hidden="true">One</span>'),
      ),
      row(card('<i>One<br>two</i>'), card('<i>One</i>')),
      row(
        '<div class="card" style="rotate: 2deg"><p>One<br>two</p></div>',
        '<div class="card" style="rotate: 2deg"><p>One</p></div>',
      ),
      row(card('Kit<small>One<br>two</small>'), card('Pen<small>One</small>')),
      row(
        '<ul class="card"><li>One<br>two</li><li>Three</li></ul>',
        '<ul class="card"><li>One</li><li>Two<br>three</li></ul>',
      ),
    ].join(''),
  );
  await expect(rowConsistencyProblems(page)).resolves.toStrictEqual([]);
});

test('a text with nothing above or below it may differ, and one under an icon may not', async () => {
  const style = `${STYLE} li { width: 150px; } svg { flex: none; }`;
  const icon = '<svg width="20" height="20"><path d="M0 0h20v20h-20z" /></svg>';
  const items = (start: string): string =>
    row(`<li>${start}<p>Pencils<br>and pens</p></li>`, `<li>${start}<p>Books</p></li>`);
  const beside = await fixturePage(
    `${style} li { display: flex; }`,
    [items(icon), row('<p>One<br>two</p>', '<p>One</p>')].join(''),
  );
  await expect(rowConsistencyProblems(beside)).resolves.toStrictEqual([]);
  const below = await fixturePage(style, items(icon));
  await expect(rowConsistencyProblems(below)).resolves.toStrictEqual([
    expect.stringMatching(/^"Pencilsand pens" takes 2 lines and "Books" beside it takes 1/u),
  ]);
});

test('a card twice as wide as the others is not in their row', async () => {
  const page = await fixturePage(
    `${STYLE} .card:first-child { width: 300px; }`,
    row(card('Pencils, pens, and books'), card('Pencils, pens, and books')),
  );
  await expect(rowConsistencyProblems(page)).resolves.toStrictEqual([]);
});

test('a row that scrolls sideways compares only the places of the cards on the screen', async () => {
  const style = `${STYLE} .row { overflow-x: auto; } .card { flex: none; } h3 { min-height: 48px; }`;
  for (const place of ['start', 'end']) {
    const level = await fixturePage(
      `${style} h3 { align-content: ${place}; }`,
      scrolledRow('<p class="price">$ 10</p>'),
    );
    await expect(rowConsistencyProblems(level)).resolves.toStrictEqual([]);
  }
  const shifted = await fixturePage(style, scrolledRow('<p>New</p><p class="price">$ 10</p>'));
  await expect(rowConsistencyProblems(shifted)).resolves.toStrictEqual([
    expect.stringMatching(/^"\$ 10" in "Onetwo" sits 24 pixels lower than "\$ 20" in "A"/u),
  ]);
});

test('a gallery of many cards compares only places', async () => {
  const style = `${STYLE} .row { display: grid; grid-template-columns: repeat(2, 150px); }`;
  const names = Array.from({ length: 11 }, (_item, index) => card(`Drawing ${String(index)}`));
  const named = await fixturePage(style, row(card('Pencils<br>and pens'), card('Books'), ...names));
  await expect(rowConsistencyProblems(named)).resolves.toStrictEqual([]);
  const shifted = await fixturePage(
    style,
    row(
      '<div class="card"><p>Pencils<br>and pens</p><h3>9 colors</h3></div>',
      '<div class="card"><p>Books</p><h3>7 colors</h3></div>',
      ...names,
    ),
  );
  await expect(rowConsistencyProblems(shifted)).resolves.toStrictEqual([
    `"9 colors" in "Pencilsand pens" sits 24 pixels lower than "7 colors" in "Books" beside it, pin it to the same place in every card, ${EVERY_WIDTH}`,
  ]);
});

test('the controls of a row have the same height', async () => {
  const style =
    '.row { align-items: center; display: flex; gap: 10px; } a, button, input { background: gold; border: 0; box-sizing: border-box; height: 44px; padding: 0 16px; }';
  const controls =
    '<input aria-label="Name"><button type="button">Send</button><a class="help" href="#help">Help</a><input type="checkbox">';
  const uneven = await fixturePage(`${style} button { height: 52px; }`, row(controls));
  await expect(rowConsistencyProblems(uneven)).resolves.toStrictEqual([
    `"Send" is 52 pixels tall and "Name" beside it is 44, give the controls of a row the same height, ${EVERY_WIDTH}`,
  ]);
  const even = await fixturePage(
    `${style} .help { background: none; height: 24px; } [type="checkbox"] { height: 20px; }`,
    row(controls),
  );
  await expect(rowConsistencyProblems(even)).resolves.toStrictEqual([]);
});

test('parts that do not stand beside each other in the page are not a row', async () => {
  const cards = [card('One<br>two'), card('One')].join('');
  const buttons =
    '<button style="height: 44px">One</button><button style="height: 52px">Two</button>';
  const page = await fixturePage(
    `${STYLE} button { background: gold; } .column, .pile, .stairs { display: grid; } .pile .card { grid-area: 1 / 1; } .stairs { grid-template-columns: 100px 100px; } .stairs button:last-child { grid-area: 2 / 2; } .pinned button { position: absolute; } .pinned button:last-child { left: 200px; }`,
    [
      row(...['column', 'pile'].map((name) => `<div class="${name}">${cards}</div>`)),
      ...['pinned row', 'stairs'].map((name) => `<div class="${name}">${buttons}</div>`),
      `<footer class="row">${cards}</footer>`,
    ].join(''),
  );
  await expect(rowConsistencyProblems(page)).resolves.toStrictEqual([]);
});

function card(text: string): string {
  return `<div class="card"><p>${text}</p></div>`;
}

function scrolledRow(price: string): string {
  return row(
    `<div class="card"><h3>One<br>two</h3>${price}</div>`,
    ...['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].map(
      (name) => `<div class="card"><h3>${name}</h3><p class="price">$ 20</p></div>`,
    ),
  );
}

function row(...cards: ReadonlyArray<string>): string {
  return `<main><div class="row">${cards.join('')}</div></main>`;
}

test('the values of a definition list take any number of lines and start at one place', async () => {
  const style = `${STYLE} dl, dd { margin: 0; } dt, dd { font: 16px/24px sans-serif; }`;
  const long = await fixturePage(
    style,
    recordList(record('Cost', '$ 10<br>+ $ 5'), record('Profit', '$ 5')),
  );
  await expect(rowConsistencyProblems(long)).resolves.toStrictEqual([]);
  const shifted = recordList(record('Total<br>cost', '$ 15'), record('Profit', '$ 5'));
  const loose = await fixturePage(style, shifted);
  await expect(rowConsistencyProblems(loose)).resolves.toStrictEqual([
    `"$ 15" in "Totalcost" sits 24 pixels lower than "$ 5" in "Profit" beside it, pin it to the same place in every card, ${EVERY_WIDTH}`,
  ]);
  const pinned = await fixturePage(
    `${style} .card { display: flex; flex-direction: column; } dd { margin-top: auto; }`,
    shifted,
  );
  await expect(rowConsistencyProblems(pinned)).resolves.toStrictEqual([]);
});

test('columns that hold cards compare only where their cards start', async () => {
  const columns = ['Grapes', 'Pears<br>and plums'].map(
    (note) =>
      `<div class="card"><p>${note}</p><ul><li><a href="/">Ripe ${note.length}</a></li></ul></div>`,
  );
  const style = `${STYLE} li { background: silver; list-style: none; } p { margin: 0; }`;
  const loose = await fixturePage(style, row(...columns));
  await expect(rowConsistencyProblems(loose)).resolves.toStrictEqual([
    expect.stringContaining('"Ripe 18" in "Pearsand plums" sits 24 pixels lower than "Ripe 6"'),
  ]);
  const level = await fixturePage(`${style} p { min-height: 48px; }`, row(...columns));
  await expect(rowConsistencyProblems(level)).resolves.toStrictEqual([]);
  const tags = await fixturePage(
    `${style} p { min-height: 48px; } li { width: 40px; }`,
    row(...columns),
  );
  await expect(rowConsistencyProblems(tags)).resolves.toStrictEqual([
    expect.stringContaining('"Pearsand plums"'),
  ]);
});

function record(name: string, value: string): string {
  return `<div class="card"><dt>${name}</dt><dd>${value}</dd></div>`;
}

function recordList(...records: ReadonlyArray<string>): string {
  return `<main><dl class="row">${records.join('')}</dl></main>`;
}
