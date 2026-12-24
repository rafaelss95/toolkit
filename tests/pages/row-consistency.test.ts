import { expect, test } from 'vitest';
import { rowConsistencyProblems } from '#source/pages/row-consistency';
import { fixturePage } from '#tests/pages/fixture-page';

const EVERY_WIDTH = 'at 360, 390, 640, 820, 1024, 1100, 1280, 1440 pixels';
const STYLE =
  '.row { display: flex; gap: 10px; } .card { width: 150px; } h3, p { font: 16px/24px sans-serif; margin: 0; }';

test('the texts of a row take the same number of lines', async () => {
  const uneven = await fixturePage(STYLE, row(card('Pencils<br>and pens'), card('Books')));
  await expect(rowConsistencyProblems(uneven)).resolves.toEqual([
    `"Pencilsand pens" takes 2 lines and "Books" beside it takes 1, give the texts of a row the same number of lines, ${EVERY_WIDTH}`,
  ]);
  const even = await fixturePage(
    STYLE,
    row(card('Pencils<br>and pens'), card('Books<br>and bags')),
  );
  await expect(rowConsistencyProblems(even)).resolves.toEqual([]);
});

test('a row that breaks at one width names that width', async () => {
  const page = await fixturePage(
    `${STYLE} br { display: none; } @media (min-width: 1300px) { br { display: inline; } }`,
    row(card('Pencils <br>and pens'), card('Books')),
  );
  await expect(rowConsistencyProblems(page)).resolves.toEqual([
    '"Pencils and pens" takes 2 lines and "Books" beside it takes 1, give the texts of a row the same number of lines, at 1440 pixels',
  ]);
});

test('a price that one card pushes down is found, and a price pinned to the end is not', async () => {
  const body = row(
    '<div class="card"><h3>Kit</h3><p class="note">New</p><p class="price">$ 10</p></div>',
    '<div class="card"><h3>Sheet</h3><p class="price">$ 20</p></div>',
  );
  const shifted = await fixturePage(STYLE, body);
  await expect(rowConsistencyProblems(shifted)).resolves.toEqual([
    `"$ 10" in "Kit" sits 24 pixels lower than "$ 20" in "Sheet" beside it, pin it to the same place in every card, ${EVERY_WIDTH}`,
  ]);
  const pinned = await fixturePage(
    `${STYLE} .card { display: flex; flex-direction: column; } .price { margin-top: auto; }`,
    body,
  );
  await expect(rowConsistencyProblems(pinned)).resolves.toEqual([]);
});

test('a part keeps its name when its place in the card differs', async () => {
  const page = await fixturePage(
    STYLE,
    row(
      '<div class="card"><h3>Kit</h3><p>New</p><div><p data-part="price">$ 10</p></div></div>',
      '<div class="card"><h3>Sheet</h3><p data-part="price">$ 20</p></div>',
    ),
  );
  await expect(rowConsistencyProblems(page)).resolves.toEqual([
    expect.stringMatching(/^"\$ 10" in "Kit" sits 24 pixels lower than "\$ 20" in "Sheet"/u),
  ]);
});

test('a small and a large text on the same line count as one line', async () => {
  const page = await fixturePage(
    `${STYLE} b { font-size: 24px; }`,
    row(card('$ <b>10</b>'), card('$ 20')),
  );
  await expect(rowConsistencyProblems(page)).resolves.toEqual([]);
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
      row(card('<small>One<br>two</small>'), card('<small>One</small>')),
      row(
        '<ul class="card"><li>One<br>two</li><li>Three</li></ul>',
        '<ul class="card"><li>One</li><li>Two<br>three</li></ul>',
      ),
    ].join(''),
  );
  await expect(rowConsistencyProblems(page)).resolves.toEqual([]);
});

test('a row that scrolls sideways compares only the places of the cards on the screen', async () => {
  const style = `${STYLE} .row { overflow-x: auto; } .card { flex: none; } h3 { min-height: 48px; }`;
  const level = await fixturePage(style, scrolledRow('<p class="price">$ 10</p>'));
  await expect(rowConsistencyProblems(level)).resolves.toEqual([]);
  const shifted = await fixturePage(style, scrolledRow('<p>New</p><p class="price">$ 10</p>'));
  await expect(rowConsistencyProblems(shifted)).resolves.toEqual([
    expect.stringMatching(/^"\$ 10" in "Onetwo" sits 24 pixels lower than "\$ 20" in "A"/u),
  ]);
});

test('the controls of a row have the same height', async () => {
  const style =
    '.row { align-items: center; display: flex; gap: 10px; } a, button, input { background: gold; border: 0; box-sizing: border-box; height: 44px; padding: 0 16px; }';
  const controls =
    '<input aria-label="Name"><button type="button">Send</button><a class="help" href="#help">Help</a><input type="checkbox">';
  const uneven = await fixturePage(`${style} button { height: 52px; }`, row(controls));
  await expect(rowConsistencyProblems(uneven)).resolves.toEqual([
    `"Send" is 52 pixels tall and "Name" beside it is 44, give the controls of a row the same height, ${EVERY_WIDTH}`,
  ]);
  const even = await fixturePage(
    `${style} .help { background: none; height: 24px; } [type="checkbox"] { height: 20px; }`,
    row(controls),
  );
  await expect(rowConsistencyProblems(even)).resolves.toEqual([]);
});

test('the columns of a footer and cards under each other are not a row', async () => {
  const cards = [card('One<br>two'), card('One')];
  const page = await fixturePage(
    `${STYLE} .column { display: grid; }`,
    `${row(`<div class="column">${cards.join('')}</div>`)}<footer class="row">${cards.join('')}</footer>`,
  );
  await expect(rowConsistencyProblems(page)).resolves.toEqual([]);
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
